import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { ClientExtensionActivationContext, ClientRendererContext } from '@loom-studio/extension-sdk'

type Totals = {
  requests: number
  completedRequests: number
  failedRequests: number
  usageReportedRequests: number
  cacheReportedRequests: number
  cacheHitRequests: number
  inputTokens: number
  outputTokens: number
  totalTokens: number
  cacheInputTokens: number
  cacheHitTokens: number
  cacheMissTokens: number
  reasoningTokens: number
  costReportedRequests: number
  estimatedCostCnyNanos: number
  estimatedCostUsdNanos: number
}
type Daily = Totals & { date: string }
type CostCurrency = 'CNY' | 'USD'
type Profile = { id: string; displayName: string; baseUrl: string; enabledModelIds: string[] }
type Snapshot = {
  profiles: Profile[]
  selectedProfileId?: string
  days: Daily[]
  totals: Totals
  projectTotals?: Totals
  usageSubscribed: boolean
  today: string
  generatedAt: string
}
type Balance = {
  providerProfileId: string
  displayName: string
  baseUrl: string
  checkedAt: string
  available: boolean
  balances: Array<{ currency: string; totalBalance: string; grantedBalance: string; toppedUpBalance: string }>
}
type Call = <T>(method: string, params?: Record<string, unknown>) => Promise<T>

const EMPTY_TOTALS: Totals = {
  requests: 0, completedRequests: 0, failedRequests: 0,
  usageReportedRequests: 0, cacheReportedRequests: 0, cacheHitRequests: 0,
  inputTokens: 0, outputTokens: 0, totalTokens: 0,
  cacheInputTokens: 0, cacheHitTokens: 0, cacheMissTokens: 0, reasoningTokens: 0,
  costReportedRequests: 0, estimatedCostCnyNanos: 0, estimatedCostUsdNanos: 0,
}

const number = (value: number) => value.toLocaleString('zh-CN')
const costCurrency = (balance?: Balance): CostCurrency => {
  const currencies = balance?.balances.map(item => item.currency.toUpperCase()) ?? []
  return currencies.includes('USD') && !currencies.includes('CNY') ? 'USD' : 'CNY'
}
const costNanos = (totals: Totals, currency: CostCurrency) => currency === 'USD' ? totals.estimatedCostUsdNanos : totals.estimatedCostCnyNanos
const money = (nanos: number, currency: CostCurrency) => {
  const amount = nanos / 1_000_000_000
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: amount !== 0 && Math.abs(amount) < 0.01 ? 6 : 2,
  }).format(amount)
}
const compact = (value: number) => value >= 1_000_000 ? `${(value / 1_000_000).toFixed(2)}M` : value >= 1000 ? `${(value / 1000).toFixed(1)}k` : number(value)
const percent = (hit: number, input: number) => input > 0 ? `${(hit / input * 100).toFixed(2)}%` : '—'
const time = (value?: string) => value ? new Date(value).toLocaleString() : '—'

function friendlyError(reason: unknown, scope: 'snapshot' | 'balance'): string {
  const message = reason instanceof Error ? reason.message : String(reason)
  if (/RPC method not found/i.test(message)) {
    return scope === 'snapshot'
      ? 'DeepSeek 统计服务尚未启动或尚未完成加载。请确认扩展中心里的 server 模块已启用，稍等片刻后重试。'
      : 'DeepSeek 余额服务尚未启动或尚未完成加载。请确认扩展中心里的 server 模块已启用，稍等片刻后重试。'
  }
  if (/not allowed to subscribe|events\.subscribe.*usage/i.test(message)) {
    return 'DeepSeek 统计服务缺少 usage 事件订阅权限。请在扩展中心勾选 server: events.subscribe: usage 并重载模块。'
  }
  if (/not allowed to read Provider Profiles|Provider Profile metadata is not available/i.test(message)) {
    return '扩展缺少读取 Provider Profile 的权限，请重新启用并确认模块权限。'
  }
  if (/not allowed to request Provider endpoints|Provider endpoint requests are not available/i.test(message)) {
    return '扩展缺少发起 Provider 账户查询的权限，请重新启用并确认模块权限。'
  }
  if (/unsupported_endpoint|Provider requests must stay on the configured HTTPS origin|Provider has no API base URL|request path or API base URL is invalid/i.test(message)) {
    return '该 Provider Profile 的 API 地址不支持账户查询。'
  }
  if (/credential is not configured|credential field is missing|credential_missing/i.test(message)) {
    return '该 DeepSeek Provider Profile 尚未配置有效的 API Key。'
  }
  if (/timed out|timeout/i.test(message)) {
    return scope === 'balance' ? 'DeepSeek 余额查询超时，请检查网络或代理设置。' : 'DeepSeek 统计读取超时，请稍后重试。'
  }
  if (/request failed \(401\)|request failed \(403\)/i.test(message)) {
    return 'DeepSeek 余额查询被拒绝：API Key 无效或没有查询权限。'
  }
  if (/request failed \(404\)/i.test(message)) {
    return '当前 DeepSeek 账户地址不支持余额接口。'
  }
  if (/request failed \(429\)/i.test(message)) {
    return 'DeepSeek 余额查询过于频繁，请稍后再试。'
  }
  if (/request failed/i.test(message)) {
    return 'DeepSeek 余额查询失败，请检查网络、代理和账户状态。'
  }
  if (/Provider response exceeds the size limit|Provider response could not be read|invalid response|invalid shape|missing required fields|余额数据/i.test(message)) {
    return 'DeepSeek 返回了无法识别的余额数据，请稍后重试。'
  }
  if (/Provider request requires a Profile ID and path|Provider endpoint request requires/i.test(message)) {
    return '余额查询请求参数不完整，请重新选择 DeepSeek Provider Profile。'
  }
  return message || '发生未知错误，请稍后重试。'
}

function deepSeekProfile(profile: Profile) {
  try {
    const url = new globalThis.URL(profile.baseUrl)
    return url.protocol === 'https:' && url.hostname === 'api.deepseek.com'
  } catch {
    return false
  }
}

function Page({ call, signal }: { call: Call; signal: AbortSignal }) {
  const [days, setDays] = useState(30)
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [profileId, setProfileId] = useState<string>()
  const [balance, setBalance] = useState<Balance>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>()
  const [balanceLoading, setBalanceLoading] = useState(false)
  const [balanceError, setBalanceError] = useState<string>()
  const requestSequence = useRef(0)

  const loadSnapshot = useCallback(async (requestedProfileId?: string, requestedDays = days) => {
    const sequence = ++requestSequence.current
    setLoading(true)
    setError(undefined)
    try {
      const next = await call<Snapshot>('snapshot', {
        days: requestedDays,
        ...(requestedProfileId ? { providerProfileId: requestedProfileId } : {}),
      })
      if (signal.aborted || sequence !== requestSequence.current) return
      setSnapshot(next)
      setProfileId(next.selectedProfileId)
      if (!next.selectedProfileId) setBalance(undefined)
    } catch (reason) {
      if (signal.aborted || sequence !== requestSequence.current) return
      setError(friendlyError(reason, 'snapshot'))
    } finally {
      if (!signal.aborted && sequence === requestSequence.current) setLoading(false)
    }
  }, [call, days, signal])

  const loadBalance = useCallback(async (requestedProfileId?: string) => {
    if (!requestedProfileId) {
      setBalance(undefined)
      return
    }
    setBalanceLoading(true)
    setBalanceError(undefined)
    try {
      const next = await call<Balance>('balance', { providerProfileId: requestedProfileId })
      if (!signal.aborted) setBalance(next)
    } catch (reason) {
      if (!signal.aborted) {
        setBalance(undefined)
        setBalanceError(friendlyError(reason, 'balance'))
      }
    } finally {
      if (!signal.aborted) setBalanceLoading(false)
    }
  }, [call, signal])

  useEffect(() => { void loadSnapshot() }, [loadSnapshot])
  useEffect(() => { void loadBalance(profileId) }, [loadBalance, profileId])

  useEffect(() => {
    if (signal.aborted) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadSnapshot(profileId)
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [loadSnapshot, profileId, signal])

  const profile = snapshot?.profiles.find(item => item.id === profileId)
  const totals = snapshot?.totals ?? EMPTY_TOTALS
  const projectTotals = snapshot?.projectTotals ?? totals
  const currency = costCurrency(balance)
  const todayUsage = snapshot?.days.find(day => day.date === snapshot.today)
  const hitRate = percent(totals.cacheHitTokens, totals.cacheInputTokens)
  const requestHitRate = totals.cacheReportedRequests > 0 ? `${(totals.cacheHitRequests / totals.cacheReportedRequests * 100).toFixed(0)}%` : '—'
  const unpricedUsage = Math.max(0, totals.usageReportedRequests - totals.costReportedRequests)
  const projectUnpricedUsage = Math.max(0, projectTotals.usageReportedRequests - projectTotals.costReportedRequests)
  const chartMax = useMemo(() => Math.max(1, ...(snapshot?.days ?? []).map(day => day.cacheInputTokens)), [snapshot?.days])
  const visibleDays = useMemo(() => [...(snapshot?.days ?? [])].reverse(), [snapshot?.days])

  function changeDays(next: number) {
    setDays(next)
  }

  if (loading && !snapshot) return <div className="ds-state" role="status">正在读取 DeepSeek 统计…</div>
  if (error && !snapshot) return <div className="ds-state ds-error" role="alert"><strong>统计读取失败</strong><span>{error}</span><button type="button" onClick={() => void loadSnapshot(profileId)}>重试</button></div>
  if (!snapshot?.profiles.length) return <div className="ds-state"><strong>还没有官方 DeepSeek 账户</strong><span>请先在模型设置中添加 Base URL 为 https://api.deepseek.com 的 Provider Profile。</span></div>

  return <div className="ds-page">
    <style>{css}</style>
    <header className="ds-header">
      <div>
        <h2>用量、费用与余额</h2>
        <p>费用由本扩展按 DeepSeek 官方价格估算；宿主仅转发每次模型调用的 Token 用量。</p>
      </div>
      <div className="ds-actions">
        <select aria-label="DeepSeek 账户" value={profileId ?? ''} onChange={event => { const next = event.target.value; setProfileId(next); setBalance(undefined); void loadSnapshot(next, days) }}>
          {snapshot.profiles.map(item => <option key={item.id} value={item.id}>{item.displayName}</option>)}
        </select>
        <div className="ds-range" role="group" aria-label="统计范围">
          {[7, 30, 90].map(value => <button type="button" key={value} data-active={days === value} onClick={() => changeDays(value)}>{value} 天</button>)}
        </div>
        <button type="button" className="ds-refresh" disabled={loading} onClick={() => { void loadSnapshot(profileId); void loadBalance(profileId) }}>
          <span aria-hidden="true">↻</span>{loading ? '刷新中' : '刷新'}
        </button>
      </div>
    </header>

    {snapshot.usageSubscribed === false && <div className="ds-warning" role="status">
      <strong>尚未获得 usage 事件权限</strong>
      <span>当前 DeepSeek 调用不会写入统计。请在扩展中心勾选 server: events.subscribe: usage，然后重载 server 模块。</span>
    </div>}
    {error && <div className="ds-inline-error" role="alert">{error}</div>}

    <section className="ds-section">
      <div className="ds-section-heading">
        <div><h3>账户余额</h3><p>{profile?.displayName} · {profile?.baseUrl}</p></div>
        <div className="ds-section-actions"><span>{balance ? `更新于 ${time(balance.checkedAt)}` : ''}</span><button type="button" disabled={balanceLoading} onClick={() => void loadBalance(profileId)}>{balanceLoading ? '查询中…' : '刷新余额'}</button></div>
      </div>
      {balanceError && <div className="ds-inline-error" role="alert"><span>{balanceError}</span><button type="button" disabled={balanceLoading} onClick={() => void loadBalance(profileId)}>重试</button></div>}
      {!balance && !balanceError && balanceLoading && <div className="ds-placeholder">正在查询 DeepSeek 余额…</div>}
      {balance && <>
        <div className="ds-balance-state" data-available={balance.available}>{balance.available ? '账户可用' : '余额不足或账户不可用'}</div>
        <div className="ds-balance-grid">
          {balance.balances.map(item => <article className="ds-balance-card" key={item.currency}>
            <span>{item.currency}</span>
            <strong>{item.totalBalance}</strong>
            <dl><div><dt>赠送余额</dt><dd>{item.grantedBalance}</dd></div><div><dt>充值余额</dt><dd>{item.toppedUpBalance}</dd></div></dl>
          </article>)}
        </div>
      </>}
    </section>

    <section className="ds-section">
      <div className="ds-section-heading">
        <div><h3>API 消费</h3><p>经此 DeepSeek 账户产生的调用 · 最近 {days} 天 · 币种 {currency}</p></div>
      </div>
      <div className="ds-metrics">
        <Metric label="项目累计" value={money(costNanos(projectTotals, currency), currency)} note="本扩展启用后，当前项目和该账户的累计已计价调用" />
        <Metric label={`最近 ${days} 天`} value={money(costNanos(totals, currency), currency)} note="所选统计范围内的估算消费" />
        <Metric label="今日" value={todayUsage ? money(costNanos(todayUsage, currency), currency) : money(0, currency)} note="按调用完成时的价格与峰谷时段估算" />
        <Metric label="已计价调用" value={`${number(totals.costReportedRequests)} / ${number(totals.usageReportedRequests)}`} note={unpricedUsage ? `${number(unpricedUsage)} 次有 usage 的调用未计价` : '范围内全部 usage 均已计价'} />
      </div>
      <p className="ds-note">按 DeepSeek 官方 {currency === 'CNY' ? '人民币' : '美元'}模型价，分别计算缓存命中输入、缓存未命中输入和输出 Token；峰谷时段按调用完成时的北京时间工作日划分，暂未扣除中国法定节假日。未知模型或缺少输入/输出 Token 的调用不计价，余额扣减以 DeepSeek 实际账单为准。</p>
      {projectUnpricedUsage > 0 && <p className="ds-note">项目累计中有 {number(projectUnpricedUsage)} 次已有 usage 记录但缺少可计价数据，这些调用未计入累计费用。</p>}
    </section>

    <section className="ds-section">
      <div className="ds-section-heading">
        <div><h3>缓存命中</h3><p>统计范围：最近 {days} 天 · 生成于 {time(snapshot.generatedAt)}</p></div>
      </div>
      <div className="ds-metrics">
        <Metric label="Token 命中率" value={hitRate} note={`${compact(totals.cacheHitTokens)} / ${compact(totals.cacheInputTokens)} 可统计输入`} />
        <Metric label="缓存命中" value={compact(totals.cacheHitTokens)} note="DeepSeek 上报的 cache hit tokens" />
        <Metric label="缓存未命中" value={compact(totals.cacheMissTokens)} note="按输入 Token 减去命中 Token 计算" />
        <Metric label="模型调用" value={number(totals.requests)} note={`${number(totals.usageReportedRequests)} 次有 usage · ${number(totals.failedRequests)} 次失败/取消`} />
      </div>
      <div className="ds-subgrid">
        <div><span>输入 Token</span><strong>{compact(totals.inputTokens)}</strong></div>
        <div><span>输出 Token</span><strong>{compact(totals.outputTokens)}</strong></div>
        <div><span>总 Token</span><strong>{compact(totals.totalTokens)}</strong></div>
        <div><span>有缓存上报的命中请求</span><strong>{requestHitRate}</strong></div>
      </div>
      {totals.usageReportedRequests > totals.cacheReportedRequests && <p className="ds-note">有 {number(totals.usageReportedRequests - totals.cacheReportedRequests)} 次调用没有返回可同时比较的输入与缓存字段，未计入命中率。</p>}
    </section>

    <section className="ds-section">
      <div className="ds-section-heading"><div><h3>每日用量与费用</h3><p>DeepSeek 缓存统计、费用估算与余额数据均保存在本扩展中。</p></div></div>
      {visibleDays.length ? <div className="ds-table-wrap"><table className="ds-table">
        <thead><tr><th>日期</th><th>请求</th><th>输入</th><th>命中</th><th>未命中</th><th>命中率</th><th>估算费用</th></tr></thead>
        <tbody>{visibleDays.map(day => <tr key={day.date}>
          <td><strong>{day.date}</strong><span className="ds-bar"><i style={{ width: `${day.cacheHitTokens / chartMax * 100}%` }} /><b style={{ width: `${day.cacheMissTokens / chartMax * 100}%` }} /></span></td>
          <td>{number(day.requests)}</td>
          <td>{compact(day.inputTokens)}</td>
          <td>{compact(day.cacheHitTokens)}</td>
          <td>{compact(day.cacheMissTokens)}</td>
          <td>{percent(day.cacheHitTokens, day.cacheInputTokens)}</td>
          <td title={day.costReportedRequests < day.usageReportedRequests ? '部分 usage 调用未计价' : undefined}>{day.costReportedRequests > 0 ? money(costNanos(day, currency), currency) : '—'}{day.costReportedRequests < day.usageReportedRequests ? ' *' : ''}</td>
        </tr>)}</tbody>
      </table></div> : <div className="ds-placeholder">这个时间范围还没有 DeepSeek 调用。启用扩展后产生的新调用会按天聚合到这里。</div>}
    </section>
  </div>
}

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="ds-metric"><span>{label}</span><strong>{value}</strong><small>{note}</small></div>
}

export function activate(ctx: ClientExtensionActivationContext) {
  const call: Call = (method, params) => ctx.rpc.call(`official.deepseek-statistics.${method}`, params as never) as never
  ctx.renderers.register({
    id: 'statistics',
    name: 'DeepSeek 统计',
    surface: 'statistics.page',
    instanceScope: 'workspace',
    adapter: 'shadow',
  }, {
    mount(root: HTMLElement, renderer: ClientRendererContext) {
      root.style.height = '100%'
      root.style.minHeight = '0'
      const reactRoot = createRoot(root)
      reactRoot.render(<Page call={call} signal={renderer.signal} />)
      return { dispose() { reactRoot.unmount() } }
    },
  })
}

const css = `
:host { display:block; height:100%; min-height:0; color:var(--loom-color-text); }
* { box-sizing:border-box; }
.ds-page { height:100%; overflow:auto; padding:22px 24px 32px; font-size:13px; background:var(--loom-color-surface); }
.ds-header { display:flex; align-items:flex-start; justify-content:space-between; gap:24px; padding-bottom:18px; border-bottom:1px solid var(--loom-color-divider); }
.ds-eyebrow { color:var(--loom-color-accent); font-size:10px; letter-spacing:.12em; font-weight:600; }
.ds-header h2 { margin:5px 0 6px; font-size:22px; line-height:1.2; }
.ds-header p, .ds-section-heading p { margin:0; color:var(--loom-color-text-muted); font-size:12px; }
.ds-actions { display:flex; align-items:center; flex-wrap:wrap; justify-content:flex-end; gap:8px; }
.ds-actions select, .ds-actions button, .ds-section-actions button, .ds-state button { min-height:30px; border:1px solid var(--loom-color-border); border-radius:8px; background:var(--loom-color-surface-subtle); color:var(--loom-color-text); padding:0 10px; font:inherit; cursor:pointer; }
.ds-actions select:focus-visible, .ds-actions button:focus-visible, .ds-section-actions button:focus-visible { outline:2px solid var(--loom-color-accent); outline-offset:2px; }
.ds-range { display:flex; gap:2px; padding:2px; border:1px solid var(--loom-color-divider); border-radius:9px; }
.ds-range button { border:0; background:transparent; min-height:24px; color:var(--loom-color-text-muted); }
.ds-range button[data-active='true'] { background:var(--loom-color-surface-emphasis); color:var(--loom-color-text); }
.ds-refresh { display:inline-flex; align-items:center; gap:6px; }
.ds-section { margin-top:18px; padding:18px; border:1px solid var(--loom-color-divider); border-radius:12px; background:color-mix(in srgb, var(--loom-color-background) 28%, var(--loom-color-surface)); }
.ds-section-heading { display:flex; justify-content:space-between; align-items:flex-start; gap:16px; margin-bottom:14px; }
.ds-section-heading h3 { margin:0 0 4px; font-size:15px; }
.ds-section-actions { display:flex; align-items:center; gap:10px; color:var(--loom-color-text-subtle); font-size:11px; }
.ds-section-actions button { color:var(--loom-color-text-muted); font-size:12px; }
.ds-balance-state { display:inline-flex; align-items:center; padding:4px 8px; margin-bottom:12px; border-radius:99px; color:var(--loom-color-success); background:color-mix(in srgb, var(--loom-color-success) 12%, transparent); font-size:11px; }
.ds-balance-state[data-available='false'] { color:var(--loom-color-danger); background:color-mix(in srgb, var(--loom-color-danger) 12%, transparent); }
.ds-balance-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:12px; }
.ds-balance-card { padding:15px; border:1px solid var(--loom-color-divider); border-radius:10px; background:var(--loom-color-surface-subtle); }
.ds-balance-card > span { color:var(--loom-color-text-muted); font-size:11px; }
.ds-balance-card > strong { display:block; margin:5px 0 14px; font-size:26px; font-variant-numeric:tabular-nums; }
.ds-balance-card dl { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin:0; }
.ds-balance-card dl div { display:flex; flex-direction:column; gap:3px; }
.ds-balance-card dt { color:var(--loom-color-text-muted); font-size:10px; }
.ds-balance-card dd { margin:0; font-size:12px; font-variant-numeric:tabular-nums; }
.ds-metrics { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); border-block:1px solid var(--loom-color-divider); }
.ds-metric { display:flex; flex-direction:column; gap:6px; padding:14px 16px; border-left:1px solid var(--loom-color-divider); min-width:0; }
.ds-metric:first-child { border-left:0; padding-left:0; }
.ds-metric span { color:var(--loom-color-text-muted); font-size:11px; }
.ds-metric strong { font-size:22px; font-variant-numeric:tabular-nums; }
.ds-metric small { color:var(--loom-color-text-subtle); font-size:10px; line-height:1.4; }
.ds-subgrid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; margin-top:14px; }
.ds-subgrid > div { display:flex; justify-content:space-between; gap:8px; padding:9px 10px; border-radius:8px; background:color-mix(in srgb, var(--loom-color-text) 4%, transparent); }
.ds-subgrid span { color:var(--loom-color-text-muted); font-size:11px; }
.ds-subgrid strong { font-size:12px; font-variant-numeric:tabular-nums; }
.ds-note { margin:12px 0 0; color:var(--loom-color-text-muted); font-size:11px; }
.ds-table-wrap { overflow:auto; }
.ds-table { width:100%; border-collapse:collapse; font-variant-numeric:tabular-nums; }
.ds-table th { padding:0 10px 8px; color:var(--loom-color-text-subtle); font-size:10px; font-weight:500; text-align:right; white-space:nowrap; }
.ds-table th:first-child, .ds-table td:first-child { text-align:left; }
.ds-table td { padding:10px; border-top:1px solid var(--loom-color-divider); text-align:right; font-size:12px; }
.ds-table td:first-child { min-width:160px; }
.ds-table td strong { display:block; margin-bottom:5px; font-size:11px; font-weight:500; }
.ds-bar { display:flex; width:100%; height:3px; overflow:hidden; border-radius:2px; background:var(--loom-color-divider); }
.ds-bar i { display:block; height:100%; background:var(--loom-color-success); }
.ds-bar b { display:block; height:100%; background:var(--loom-color-warning); }
.ds-placeholder, .ds-state { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; min-height:220px; padding:28px; color:var(--loom-color-text-muted); text-align:center; }
.ds-state { height:100%; }
.ds-state strong { color:var(--loom-color-text); font-size:15px; }
.ds-state button { margin-top:6px; }
.ds-error { color:var(--loom-color-danger); }
.ds-inline-error { display:flex; align-items:center; justify-content:space-between; gap:12px; margin:10px 0; padding:9px 11px; border-radius:8px; color:var(--loom-color-danger); background:color-mix(in srgb, var(--loom-color-danger) 9%, transparent); font-size:12px; }
.ds-inline-error button { min-height:26px; border:1px solid currentColor; border-radius:6px; background:transparent; color:inherit; padding:0 9px; font:inherit; cursor:pointer; }
.ds-warning { display:flex; flex-direction:column; gap:4px; margin:10px 0; padding:10px 12px; border:1px solid color-mix(in srgb, var(--loom-color-warning) 38%, transparent); border-radius:8px; color:var(--loom-color-warning); background:color-mix(in srgb, var(--loom-color-warning) 9%, transparent); font-size:12px; }
.ds-warning span { color:var(--loom-color-text-muted); }
@media (max-width:760px) {
  .ds-page { padding:16px; }
  .ds-header { flex-direction:column; gap:14px; }
  .ds-actions { justify-content:flex-start; }
  .ds-metrics, .ds-subgrid { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .ds-metric:nth-child(3) { border-left:0; padding-left:0; }
}
`
