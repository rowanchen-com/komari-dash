import { afterEach, describe, expect, it, vi } from "vitest"
import { buildOverview } from "@/context/server-data-context"
import {
  buildPingChartData, clearHistoryCaches, fetchRecentNetworkData, normalizeLatestStatuses,
  normalizeNodes, normalizeServer, refreshPingChartData,
} from "./komari-rpc"
import { quotaUsed, trafficDetails } from "./traffic"

const mib = 1024 ** 2
const nodes = normalizeNodes({ a: { uuid: "a", traffic_limit: 1024 * mib, traffic_limit_type: "sum" } })
const time = "2026-12-19T09:00:00Z"
const status = {
  client: "a", time, online: true, net_total_up: 150 * mib, net_total_down: 400 * mib,
  traffic_cycle_mode: "monthly", traffic_calibrated: true,
  traffic_cycle_start: "2026-12-01T00:00:00Z", traffic_cycle_end: "2027-01-01T00:00:00Z",
}
const translate = (_: string, key: string) => key

afterEach(() => { clearHistoryCaches(); vi.unstubAllGlobals() })

describe("Komari 1.7.0 traffic ledger", () => {
  it("updates only the rates from newer reports and retains server-calibrated totals", async () => {
    const latest = normalizeLatestStatuses({ a: status })
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ jsonrpc: "2.0", result: { records: [{
      ...status, time: "2026-12-19T09:00:01Z", net_in: 195, net_out: 1024,
      net_total_up: 9000 * mib, net_total_down: 4000 * mib,
    }] } })))
    const result = await fetchRecentNetworkData(nodes, latest)
    const { overview } = buildOverview(nodes, result.statuses, new Map())
    expect(overview).toMatchObject({
      totalInSpeed: 195, totalOutSpeed: 1024, totalOutBandwidth: 150 * mib, totalInBandwidth: 400 * mib,
    })
    const details = trafficDetails(overview.servers[0], translate)
    expect(details.source).toBe("monthly · calibrated")
    expect(details.quota).toBe("0.54 GB / 1.00 GB (53.71%)")
    expect(details.period).toContain("→")
  })

  it("does not reuse old metadata when only the cycle, calibration or quota changes", () => {
    let state = buildOverview(nodes, normalizeLatestStatuses({ a: status }), new Map())
    for (const mode of ["fixed_days", "manual", "agent"]) {
      const next = buildOverview(nodes, normalizeLatestStatuses({ a: { ...status, traffic_cycle_mode: mode } }), state.serverMap)
      expect(next.overview.servers[0].traffic.mode).toBe(mode)
      state = next
    }
    const latest = normalizeLatestStatuses({ a: status })
    const first = buildOverview(nodes, latest, new Map())
    const reset = buildOverview(nodes, normalizeLatestStatuses({ a: { ...status, traffic_calibrated: false } }), first.serverMap)
    expect(reset.overview.servers[0].traffic.calibrated).toBe(false)
    const changed = buildOverview([{ ...nodes[0], traffic_limit: 100 * mib }], latest, first.serverMap)
    expect(trafficDetails(changed.overview.servers[0], translate).quota).toContain("550.00%")
    expect(trafficDetails(normalizeServer(nodes[0]), translate).quota).toBeUndefined()
  })

  it("matches the official online-only overview and all quota rules", () => {
    const latest = normalizeLatestStatuses({ a: status, b: { ...status, client: "b", online: false } })
    const { overview } = buildOverview([...nodes, { ...nodes[0], uuid: "b" }], latest, new Map())
    expect(overview.totalOutBandwidth).toBe(150 * mib)
    expect(overview.totalInBandwidth).toBe(400 * mib)
    expect((["sum", "min", "max", "up", "down"] as const).map((rule) => quotaUsed(150, 400, rule)))
      .toEqual([550, 150, 400, 150, 400])
  })
})

describe("Komari 1.7.0 ping responses", () => {
  it("discards synthetic range edges independently per task and keeps genuine loss", () => {
    const series = [
      { metric_key: "ping.latency_ms", entity_id: "a", tags: { task_id: "1" }, points: [{ time, value: 0 }] },
      { metric_key: "ping.latency_ms", entity_id: "a", tags: { task_id: "2" },
        points: [{ time, value: null }, { time: "2026-12-19T09:00:01Z", value: -1 }] },
      { metric_key: "ping.loss", entity_id: "a", tags: { task_id: "3" }, points: null },
      { metric_key: "ping.latency_ms", entity_id: "a", tags: { task_id: "4" }, points: [{ time, value: null }] },
    ]
    const data = buildPingChartData("a", [], { series }, { stats: [] })
    expect(data.tasks.map((task) => task.id)).toEqual(["1", "2"])
    expect(data.points.map((point) => [point.value, point.loss])).toEqual([[0, null], [null, 100]])
  })

  it("applies the same loss and latency validation on refresh as on initial load", async () => {
    const now = new Date().toISOString()
    const series = [{ metric_key: "ping.loss", entity_id: "a", tags: { task_id: "1" }, points: [{ time: now, value: 1 }] }]
    const stats = [{ entity_id: "a", task_id: "1", valid: 0, total: 22, latest: -1, min: -1, loss: 100, loss_approximate: true }]
    const initial = buildPingChartData("a", [], { series }, { stats })
    vi.stubGlobal("fetch", vi.fn(async (_url, options) => Response.json({
      jsonrpc: "2.0", result: JSON.parse(options.body).method === "public:queryMetrics" ? { series } : { stats },
    })))
    const result = await refreshPingChartData("a", initial, 24, new AbortController().signal)
    expect(result).toEqual(initial)
    expect(result.tasks[0]).toMatchObject({ loss: 100, latest: undefined, min: undefined, loss_approximate: true })
    expect(result.points[0]).toMatchObject({ value: null, loss: 100 })
  })
})
