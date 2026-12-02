import assert from 'node:assert/strict'
import test from 'node:test'
import { activate } from '../server.js'

function createHarness({ grantUsage = true } = {}) {
  const rpc = new Map()
  const records = new Map()
  let sequence = 0
  let usageHandler
  const profile = {
    id: 'profile-1',
    displayName: 'DeepSeek',
    providerExtensionId: 'official.openai-compatible',
    baseUrl: 'https://api.deepseek.com/v1',
    enabledModelIds: ['deepseek-chat'],
    credentialConfigured: true,
  }
  const ctx = {
    logger: { warn() {} },
    ai: {
      listProviderProfiles: async () => [profile],
      getProviderJson: async () => ({
        providerProfileId: profile.id,
        status: 200,
        ok: true,
        body: {
          is_available: true,
          balance_infos: [{ currency: 'CNY', total_balance: '10.00', granted_balance: '0.00', topped_up_balance: '10.00' }],
        },
      }),
    },
    events: {
      subscribe(_patterns, handler) {
        if (!grantUsage) throw new Error('events.subscribe usage is not granted')
        usageHandler = handler
        return { dispose() {} }
      },
    },
    rpc: {
      register(name, handler) {
        rpc.set(name, handler)
        return { dispose() {} }
      },
    },
    storage: {
      records: {
        list: async () => [...records.values()],
        create: async ({ scope, recordType, data }) => {
          const record = { id: `record-${++sequence}`, version: 1, scope, recordType, data }
          records.set(record.id, record)
          return record
        },
        update: async ({ recordId, expectedVersion, scope, recordType, data }) => {
          const record = { ...records.get(recordId), version: expectedVersion + 1, scope, recordType, data }
          records.set(record.id, record)
          return record
        },
      },
    },
  }
  activate(ctx)
  return {
    snapshot: params => rpc.get('official.deepseek-statistics.snapshot')(params),
    balance: params => rpc.get('official.deepseek-statistics.balance')(params),
    async emit(event) {
      assert.ok(usageHandler, 'usage handler was not subscribed')
      await usageHandler({ payload: event })
    },
  }
}

const usageEvent = {
  providerProfileId: 'profile-1',
  modelId: 'deepseek-chat',
  outcome: 'completed',
  usage: { inputTokens: 100, outputTokens: 20, totalTokens: 120, cacheReadTokens: 80 },
  durationMs: 42,
  providerCallId: 'call-1',
  finishedAt: '2026-11-28T00:00:00.000Z',
}

test('aggregates official DeepSeek usage into extension-owned daily records', async () => {
  const harness = createHarness()
  await harness.emit(usageEvent)
  let snapshot
  for (let attempt = 0; attempt < 50; attempt += 1) {
    snapshot = await harness.snapshot({ days: 30 })
    if (snapshot.totals.requests === 1) break
    await new Promise(resolve => setTimeout(resolve, 5))
  }
  assert.equal(snapshot.selectedProfileId, 'profile-1')
  assert.equal(snapshot.usageSubscribed, true)
  assert.deepEqual(snapshot.totals, {
    requests: 1,
    completedRequests: 1,
    failedRequests: 0,
    usageReportedRequests: 1,
    cacheReportedRequests: 1,
    cacheHitRequests: 1,
    inputTokens: 100,
    outputTokens: 20,
    totalTokens: 120,
    cacheInputTokens: 100,
    cacheHitTokens: 80,
    cacheMissTokens: 20,
    reasoningTokens: 0,
    costReportedRequests: 1,
    estimatedCostCnyNanos: 101_600,
    estimatedCostUsdNanos: 15_240,
  })
  assert.deepEqual(snapshot.projectTotals, snapshot.totals)
  assert.deepEqual((await harness.balance({ providerProfileId: 'profile-1' })).balances, [
    { currency: 'CNY', totalBalance: '10.00', grantedBalance: '0.00', toppedUpBalance: '10.00' },
  ])
})

test('keeps RPCs available and reports the missing usage grant', async () => {
  const harness = createHarness({ grantUsage: false })
  const snapshot = await harness.snapshot({ days: 30 })
  assert.equal(snapshot.usageSubscribed, false)
  assert.equal(snapshot.totals.requests, 0)
})

test('prices peak calls with cache hit and miss token rates', async () => {
  const harness = createHarness()
  await harness.emit({
    ...usageEvent,
    finishedAt: '2026-11-27T02:00:00.000Z',
    providerCallId: 'call-peak',
  })
  let snapshot
  for (let attempt = 0; attempt < 50; attempt += 1) {
    snapshot = await harness.snapshot({ days: 30 })
    if (snapshot.totals.requests === 1) break
    await new Promise(resolve => setTimeout(resolve, 5))
  }
  assert.equal(snapshot.totals.costReportedRequests, 1)
  assert.equal(snapshot.totals.estimatedCostCnyNanos, 203_200)
  assert.equal(snapshot.totals.estimatedCostUsdNanos, 30_480)
})

test('leaves unknown models out of cost estimates without losing usage', async () => {
  const harness = createHarness()
  await harness.emit({ ...usageEvent, modelId: 'custom-model', providerCallId: 'call-unknown' })
  let snapshot
  for (let attempt = 0; attempt < 50; attempt += 1) {
    snapshot = await harness.snapshot({ days: 30 })
    if (snapshot.totals.requests === 1) break
    await new Promise(resolve => setTimeout(resolve, 5))
  }
  assert.equal(snapshot.totals.usageReportedRequests, 1)
  assert.equal(snapshot.totals.costReportedRequests, 0)
  assert.equal(snapshot.totals.estimatedCostCnyNanos, 0)
})

test('keeps project totals outside the selected date range', async () => {
  const harness = createHarness()
  await harness.emit({
    ...usageEvent,
    finishedAt: '2000-01-01T00:00:00.000Z',
    providerCallId: 'call-old',
  })
  let snapshot
  for (let attempt = 0; attempt < 50; attempt += 1) {
    snapshot = await harness.snapshot({ days: 1 })
    if (snapshot.projectTotals.requests === 1) break
    await new Promise(resolve => setTimeout(resolve, 5))
  }
  assert.equal(snapshot.totals.requests, 0)
  assert.equal(snapshot.projectTotals.requests, 1)
  assert.equal(snapshot.projectTotals.estimatedCostCnyNanos, 101_600)
})
