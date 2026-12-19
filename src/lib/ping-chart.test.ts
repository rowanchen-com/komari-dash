import { describe, expect, it } from "vitest"
import { getPingChartTicks, groupPingPoints, pingSummary, smoothPingChartData } from "@/lib/ping-chart"

describe("ping chart parity", () => {
  const task = { id: "1", name: "Tokyo", interval: 30, weight: 1 }

  it("does not claim zero latency or zero loss when there are no measurements", () => {
    expect(pingSummary(task, [])).toEqual({ latest: "--", min: "--", max: "--", loss: "--" })
    expect(pingSummary({ ...task, valid: 0, loss: 100 }, [{ created_at: 1, avg_delay: 12 }]))
      .toEqual({ latest: "--", min: "--", max: "--", loss: "100.00 %" })
    expect(pingSummary({ ...task, latest: 0, min: 0, max: 12, loss: 0.5, loss_approximate: true }, []))
      .toEqual({ latest: "0.00ms", min: "0", max: "12", loss: "≈0.50 %" })
  })

  it("keeps missing and staggered timestamps distinct and resets smoothing after loss", () => {
    const series = groupPingPoints({
      tasks: [task, { ...task, id: "2" }],
      points: Array.from({ length: 16 }, (_, index) => ({
        taskId: index === 11 ? "2" : "1", time: new Date(index * 1000).toISOString(),
        value: index === 12 ? null : index > 12 ? 80 : 12, loss: index === 12 ? 100 : 0,
      })),
    })
    const all = smoothPingChartData(series.all, "All", ["1", "2"])
    expect(all[11]).not.toHaveProperty("ping_1")
    expect(all[12].ping_1).toBeNull()
    expect(all[13].ping_1).toBe(80)
    const single = smoothPingChartData(series.byTask.get("1")!, "1", ["1", "2"])
    expect(single[11]).toMatchObject({ avg_delay: null, packet_loss: 100 })
    expect(single[12].avg_delay).toBe(80)
  })

  it("omits the Komari rollup's first edge tick but keeps the right 10:00 tick", () => {
    const start = new Date(2026, 8, 24, 10).getTime()
    const data = Array.from({ length: 97 }, (_, index) => ({
      created_at: start + index * 15 * 60_000,
      ping_1: 20,
    }))
    const ticks = getPingChartTicks(data)
    expect(ticks).not.toContain(start)
    expect(ticks).toContain(start + 24 * 60 * 60_000)
  })

  it("uses the original 11-point MAD and double-EWMA peak cut in both views", () => {
    const data = Array.from({ length: 11 }, (_, index) => ({
      created_at: index,
      ping_1: index === 10 ? 100 : 10,
      avg_delay: index === 10 ? 100 : 10,
      packet_loss: index === 10 ? 25 : 0,
    }))
    const all = smoothPingChartData(data, "All", ["1"])
    const single = smoothPingChartData(data, "1", ["1"])
    expect(all.slice(0, 10)).toEqual(data.slice(0, 10))
    expect(all[10]).toMatchObject({ ping_1: 10, packet_loss: 25 })
    expect(single[10]).toMatchObject({ avg_delay: 10, packet_loss: 25 })
    expect(data[10].ping_1).toBe(100)
  })

  it("matches the original double-EWMA values for a steady rise", () => {
    const data = Array.from({ length: 12 }, (_, index) => ({
      created_at: index,
      ping_1: index + 1,
    }))
    const smoothed = smoothPingChartData(data, "All", ["1"])
    expect(smoothed[10].ping_1).toBeCloseTo(8.7325775581, 9)
    expect(smoothed[11].ping_1).toBeCloseTo(9.0325775581, 9)
  })
})
