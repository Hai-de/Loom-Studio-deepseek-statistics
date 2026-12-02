const DAILY_RECORD = 'deepseek-usage-daily'
const RECORD_VERSION = 2
const OFFICIAL_HOST = 'api.deepseek.com'
const MAX_DAYS = 365
const BEIJING_UTC_OFFSET_MS = 8 * 60 * 60 * 1000
// DeepSeek 官方模型价格换算为“每种 Token 的纳元/纳美元”，避免金额浮点累计误差。
// 来源：https://api-docs.deepseek.com/zh-cn/quick_start/pricing
const FLASH_PRICING = {
  peak: {
    cny: { hit: 40, miss: 2_000, output: 8_000 },
    usd: { hit: 6, miss: 300, output: 1_200 },
  },
  offPeak: {
    cny: { hit: 20, miss: 1_000, output: 4_000 },
    usd: { hit: 3, miss: 150, output: 600 },
  },
}
const PRO_PRICING = {
  peak: {
    cny: { hit: 300, miss: 9_000, output: 27_000 },
    usd: { hit: 44, miss: 1_320, output: 3_960 },
  },
  offPeak: {
    cny: { hit: 150, miss: 4_500, output: 13_500 },
    usd: { hit: 22, miss: 660, output: 1_980 },
  },
}
const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  year: 'numeric', month: '2-digit', day: '2-digit',
})

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

function officialDeepSeekUrl(value) {
  if (typeof value !== 'string') return undefined
  try {
    const url = new globalThis.URL(value)
    return url.protocol === 'https:' && url.hostname === OFFICIAL_HOST ? url.origin : undefined
  } catch {
    return undefined
  }
}

function localDate(value) {
  const date = new Date(value)
  return dateFormatter.format(Number.isFinite(date.getTime()) ? date : new Date())
}

function finiteCount(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0
}

function emptyTotals() {
  return {
    requests: 0, completedRequests: 0, failedRequests: 0,
    usageReportedRequests: 0, cacheReportedRequests: 0, cacheHitRequests: 0,
    inputTokens: 0, outputTokens: 0, totalTokens: 0,
    cacheInputTokens: 0, cacheHitTokens: 0, cacheMissTokens: 0, reasoningTokens: 0,
    costReportedRequests: 0,
    estimatedCostCnyNanos: 0, estimatedCostUsdNanos: 0,
  }
}

function modelPricing(modelId) {
  if (typeof modelId !== 'string') return undefined
  const key = modelId.trim().toLowerCase()
  // deepseek-chat / deepseek-reasoner 曾是 deepseek-v4-flash 两种模式的别名。
  if (key === 'deepseek-chat' || key === 'deepseek-reasoner'
    || key.startsWith('deepseek-flash') || key.startsWith('deepseek-v4-flash')) return FLASH_PRICING
  if (key.startsWith('deepseek-v4-pro')) return PRO_PRICING
  return undefined
}

function isPeakUsageTime(value) {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return false
  const beijing = new Date(date.getTime() + BEIJING_UTC_OFFSET_MS)
  const weekday = beijing.getUTCDay()
  if (weekday === 0 || weekday === 6) return false
  const hour = beijing.getUTCHours()
  return (hour >= 9 && hour < 12) || (hour >= 14 && hour < 18)
}

function emptyDaily(date, profile, modelId) {
  return {
    schemaVersion: RECORD_VERSION,
    date,
    providerProfileId: profile.id,
    providerName: profile.displayName,
    providerBaseUrl: profile.baseUrl,
    modelId,
    ...emptyTotals(),
    lastRecordedAt: new Date().toISOString(),
  }
}

function addUsage(target, usage, modelId, finishedAt) {
  if (!usage || typeof usage !== 'object') return
  target.usageReportedRequests += 1
  const input = Number.isSafeInteger(usage.inputTokens) && usage.inputTokens >= 0 ? usage.inputTokens : undefined
  const output = Number.isSafeInteger(usage.outputTokens) && usage.outputTokens >= 0 ? usage.outputTokens : undefined
  const cacheRead = Number.isSafeInteger(usage.cacheReadTokens) && usage.cacheReadTokens >= 0 ? usage.cacheReadTokens : undefined
  target.inputTokens += finiteCount(usage.inputTokens)
  target.outputTokens += finiteCount(usage.outputTokens)
  target.totalTokens += finiteCount(usage.totalTokens) || finiteCount(usage.inputTokens) + finiteCount(usage.outputTokens)
  target.reasoningTokens += finiteCount(usage.reasoningTokens)
  if (input !== undefined && cacheRead !== undefined) {
    const hit = Math.min(input, cacheRead)
    target.cacheReportedRequests += 1
    if (hit > 0) target.cacheHitRequests += 1
    target.cacheInputTokens += input
    target.cacheHitTokens += hit
    target.cacheMissTokens += Math.max(0, input - hit)
  }
  const pricing = modelPricing(modelId)
  if (pricing && input !== undefined && output !== undefined) {
    const hit = cacheRead === undefined ? 0 : Math.min(input, cacheRead)
    const miss = Math.max(0, input - hit)
    const rates = isPeakUsageTime(finishedAt) ? pricing.peak : pricing.offPeak
    const cny = hit * rates.cny.hit + miss * rates.cny.miss + output * rates.cny.output
    const usd = hit * rates.usd.hit + miss * rates.usd.miss + output * rates.usd.output
    if (Number.isSafeInteger(cny) && Number.isSafeInteger(usd)) {
      target.estimatedCostCnyNanos += cny
      target.estimatedCostUsdNanos += usd
      target.costReportedRequests += 1
    }
  }
}

function normalizeDaily(data) {
  return {
    ...emptyTotals(),
    ...data,
    schemaVersion: RECORD_VERSION,
    requests: finiteCount(data.requests),
    completedRequests: finiteCount(data.completedRequests),
    failedRequests: finiteCount(data.failedRequests),
    usageReportedRequests: finiteCount(data.usageReportedRequests),
    cacheReportedRequests: finiteCount(data.cacheReportedRequests),
    cacheHitRequests: finiteCount(data.cacheHitRequests),
    inputTokens: finiteCount(data.inputTokens),
    outputTokens: finiteCount(data.outputTokens),
    totalTokens: finiteCount(data.totalTokens),
    cacheInputTokens: finiteCount(data.cacheInputTokens),
    cacheHitTokens: finiteCount(data.cacheHitTokens),
    cacheMissTokens: finiteCount(data.cacheMissTokens),
    reasoningTokens: finiteCount(data.reasoningTokens),
    costReportedRequests: finiteCount(data.costReportedRequests),
    estimatedCostCnyNanos: finiteCount(data.estimatedCostCnyNanos),
    estimatedCostUsdNanos: finiteCount(data.estimatedCostUsdNanos),
  }
}

function aggregate(days) {
  const totals = emptyTotals()
  for (const day of days) {
    for (const key of Object.keys(totals)) totals[key] += finiteCount(day[key])
  }
  return totals
}

function readBalanceAmount(value) {
  if (typeof value === 'string' && value.trim()) return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  throw new Error('DeepSeek 返回了无法识别的余额数据。')
}

function parseDeepSeekBalance(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)
    || typeof body.is_available !== 'boolean' || !Array.isArray(body.balance_infos)) {
    throw new Error('DeepSeek 返回了无法识别的余额数据。')
  }
  return {
    available: body.is_available,
    balances: body.balance_infos.map(item => {
      if (!item || typeof item !== 'object' || Array.isArray(item) || typeof item.currency !== 'string' || !item.currency) {
        throw new Error('DeepSeek 返回了无法识别的余额数据。')
      }
      return {
        currency: item.currency,
        totalBalance: readBalanceAmount(item.total_balance),
        grantedBalance: readBalanceAmount(item.granted_balance),
        toppedUpBalance: readBalanceAmount(item.topped_up_balance),
      }
    }),
  }
}

export function activate(ctx) {
  const daily = new Map()
  let loaded
  let writeQueue = Promise.resolve()
  let usageSubscribed = false

  async function profiles() {
    return (await ctx.ai.listProviderProfiles())
      .map(profile => ({ ...profile, baseUrl: officialDeepSeekUrl(profile.baseUrl) }))
      .filter(profile => profile.baseUrl)
      .sort((left, right) => left.displayName.localeCompare(right.displayName) || left.id.localeCompare(right.id))
  }

  async function loadDaily() {
    loaded ??= ctx.storage.records.list({ scope: { kind: 'global' }, recordType: DAILY_RECORD }).then(records => {
      for (const record of records) {
        const data = normalizeDaily(record.data)
        daily.set(JSON.stringify([data.date, data.providerProfileId, data.modelId]), { record, data })
      }
    })
    await loaded
  }

  async function storeUsage(event) {
    const profile = (await profiles()).find(item => item.id === event.providerProfileId)
    if (!profile) return
    const date = localDate(event.finishedAt)
    const key = JSON.stringify([date, profile.id, event.modelId])
    const current = daily.get(key)
    const data = current ? normalizeDaily(current.data) : emptyDaily(date, profile, event.modelId)
    data.requests += 1
    data.completedRequests += event.outcome === 'completed' ? 1 : 0
    data.failedRequests += event.outcome === 'completed' ? 0 : 1
    data.providerName = profile.displayName
    data.providerBaseUrl = profile.baseUrl
    data.lastRecordedAt = event.finishedAt
    addUsage(data, event.usage, event.modelId, event.finishedAt)
    if (current) {
      const updated = await ctx.storage.records.update({
        recordId: current.record.id,
        expectedVersion: current.record.version,
        scope: { kind: 'global' },
        recordType: DAILY_RECORD,
        data,
      })
      daily.set(key, { record: updated, data })
    } else {
      const created = await ctx.storage.records.create({
        scope: { kind: 'global' },
        recordType: DAILY_RECORD,
        data,
      })
      daily.set(key, { record: created, data })
    }
  }

  ctx.rpc.register('official.deepseek-statistics.snapshot', async params => {
    await loadDaily()
    const availableProfiles = await profiles()
    const requestedProfileId = params && typeof params.providerProfileId === 'string' ? params.providerProfileId : undefined
    const profile = availableProfiles.find(item => item.id === requestedProfileId) ?? availableProfiles[0]
    if (!profile) return { profiles: [], selectedProfileId: undefined, days: [], totals: emptyTotals(), projectTotals: emptyTotals(), usageSubscribed, today: localDate(new Date().toISOString()), generatedAt: new Date().toISOString() }
    const requestedDays = params && Number.isSafeInteger(params.days) ? Math.max(1, Math.min(MAX_DAYS, params.days)) : 30
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - (requestedDays - 1))
    const from = localDate(cutoff.toISOString())
    const allRows = [...daily.values()]
      .map(item => item.data)
      .filter(item => item.providerProfileId === profile.id)
      .sort((left, right) => left.date.localeCompare(right.date) || left.modelId.localeCompare(right.modelId))
    const rows = allRows.filter(item => item.date >= from)
    const byDate = new Map()
    for (const row of rows) {
      const existing = byDate.get(row.date)
      if (!existing) byDate.set(row.date, normalizeDaily(row))
      else {
        const merged = normalizeDaily(existing)
        for (const key of Object.keys(emptyTotals())) merged[key] += finiteCount(row[key])
        byDate.set(row.date, merged)
      }
    }
    const days = [...byDate.values()].sort((left, right) => left.date.localeCompare(right.date))
    return {
      profiles: availableProfiles.map(item => ({ id: item.id, displayName: item.displayName, baseUrl: item.baseUrl, enabledModelIds: item.enabledModelIds })),
      selectedProfileId: profile.id,
      days,
      totals: aggregate(days),
      projectTotals: aggregate(allRows),
      usageSubscribed,
      today: localDate(new Date().toISOString()),
      generatedAt: new Date().toISOString(),
    }
  })

  ctx.rpc.register('official.deepseek-statistics.balance', async params => {
    if (!params || typeof params.providerProfileId !== 'string') throw new Error('请选择 DeepSeek Provider Profile。')
    const profile = (await profiles()).find(item => item.id === params.providerProfileId)
    if (!profile) throw new Error('该 Provider Profile 不是官方 api.deepseek.com 账户。')
    const response = await ctx.ai.getProviderJson({
      providerProfileId: profile.id,
      path: '/user/balance',
      auth: { kind: 'bearer' },
    })
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) throw new Error('DeepSeek 余额查询被拒绝：API Key 无效或没有查询权限。')
      if (response.status === 404) throw new Error('当前 DeepSeek 账户地址不支持余额接口。')
      if (response.status === 429) throw new Error('DeepSeek 余额查询过于频繁，请稍后再试。')
      throw new Error(`DeepSeek 余额查询失败（HTTP ${response.status}）。`)
    }
    const balance = parseDeepSeekBalance(response.body)
    return {
      providerProfileId: profile.id,
      providerExtensionId: profile.providerExtensionId,
      displayName: profile.displayName,
      baseUrl: profile.baseUrl,
      checkedAt: new Date().toISOString(),
      available: balance.available,
      balances: balance.balances,
    }
  })

  try {
    ctx.events.subscribe(['ai.usage.recorded'], event => {
      writeQueue = writeQueue
        .then(() => storeUsage(event.payload))
        .catch(error => ctx.logger.warn('DeepSeek usage aggregation failed', { event: 'deepseek.usage.failed', error: errorMessage(error) }))
    })
    usageSubscribed = true
  } catch (error) {
    // The page remains usable without the grant and explains what is missing.
    ctx.logger.warn('DeepSeek usage event subscription is unavailable', {
      event: 'deepseek.usage.subscription_unavailable',
      error: errorMessage(error),
    })
  }
}
