import { describe, expect, it } from "vitest"
import { combineNetworkHistory, networkAxis, mergeNetworkHistories } from "@/lib/network-chart"
import { formatSpeed, formatSpeedTick, formatTraffic } from "@/lib/traffic"

const KB = 1024
const MB = KB ** 2
const GB = KB ** 3
const TB = KB ** 4

describe("adaptive network display", () => {
  it.each([
    [null, "--"], [NaN, "0 B/s"], [Infinity, "0 B/s"], [-1, "0 B/s"], [0, "0 B/s"],
    [177, "177 B/s"], [326, "326 B/s"], [1023, "1023 B/s"], [KB, "1.00 KB/s"],
    [6 * KB, "6.00 KB/s"], [99.99 * KB, "99.99 KB/s"], [100 * KB, "100.0 KB/s"],
    [791440, "772.9 KB/s"], [1084399, "1.03 MB/s"], [MB, "1.00 MB/s"],
    [100 * MB, "100.00 MB/s"], [GB, "1.00 GB/s"], [2.25 * GB, "2.25 GB/s"],
  ] as const)("formats %s bytes/s as %s", (bytes, expected) => {
    expect(formatSpeed(bytes)).toBe(expected)
  })

  it.each([
    [0, "0 GB"], [1, "<0.01 MB"], [MB, "1.00 MB"], [5 * MB, "5.00 MB"],
    [6 * MB, "0.01 GB"], [GB, "1.00 GB"], [10 * GB, "10.0 GB"], [TB, "1.00 TB"],
    [123 * TB, "123.0 TB"],
  ] as const)("displays %s transferred bytes as %s", (bytes, expected) => {
    expect(formatTraffic(bytes)).toBe(expected)
  })

  it("scales low rates without rounding the raw samples or losing missing values", () => {
    const samples = [{ timestamp: 1, up: 0.125, down: 326 }, { timestamp: 2, up: 177, down: null }]
    const { top, ticks } = networkAxis(samples, 177, 0)
    expect(top).toBeCloseTo(365.12)
    expect(ticks.map(formatSpeedTick)).toEqual(["0", "183 B/s", "365 B/s"])
    expect(samples[0].up).toBe(0.125)
    expect(samples[1].down).toBeNull()
  })

  it("uses current and historical peaks in either direction with 12% headroom", () => {
    const samples = [{ timestamp: 1, up: 2 * GB, down: 3.01 * MB }]
    expect(networkAxis(samples, 1, 1).top).toBeCloseTo(2 * GB * 1.12)
    expect(networkAxis(samples, 1, 3 * GB).top).toBeCloseTo(3 * GB * 1.12)
    expect(networkAxis([], MB, 0).ticks.map(formatSpeedTick)).toEqual(["0", "573 KB/s", "1.1 MB/s"])
    expect(networkAxis([], 0, 0).top).toBeCloseTo(1.12)
  })

  it("accumulates distinct samples across polls for fifteen minutes", () => {
    const now = 1_000_000
    const old = { timestamp: now - 16 * 60_000, up: 1, down: 2 }
    const prior = { timestamp: now - 10 * 60_000, up: 3, down: 4 }
    const latest = { timestamp: now - 1_000, up: 5, down: 6 }
    expect(mergeNetworkHistories(
      { a: [old, prior] },
      { a: [latest, prior] },
      now,
    )).toEqual({ a: [prior, latest] })
  })

  it("keeps each node's history isolated while replacing a sample at the same server time", () => {
    const now = 1_000_000
    const first = { timestamp: now - 1000, up: 1, down: 2 }
    const second = { ...first, up: 10, down: 20 }
    expect(mergeNetworkHistories({ a: [first], b: [second] }, { a: [second] }, now))
      .toEqual({ a: [second], b: [second] })
  })

  it("uses coarse metrics only before the fine-grained live samples", () => {
    const metricHistory = [
      { timestamp: 40_000, up: 5, down: 5 },
      { timestamp: 70_000, up: 999, down: 999 },
    ]
    const liveHistory = [
      { timestamp: 65_000, up: 1, down: 2 },
      { timestamp: 75_000, up: 3, down: 4 },
    ]
    expect(combineNetworkHistory(metricHistory, liveHistory, 80_000)).toEqual([
      metricHistory[0], ...liveHistory,
    ])
  })

  it("retains exact backend samples between slower overview polls", () => {
    const fine = { timestamp: 65_000, up: 0.125, down: 195, raw: true as const }
    const live = [{ timestamp: 60_000, up: 1, down: 2 }, { timestamp: 70_000, up: 3, down: 4 }]
    expect(combineNetworkHistory([fine], live, 80_000)).toEqual([live[0], fine, live[1]])
  })

  it("scales back down after a spike leaves the visible window", () => {
    const recent = [{ timestamp: 999_999, up: 326, down: 177 }]
    const history = combineNetworkHistory([{ timestamp: 1, up: GB, down: 1 }], recent, 1_000_000)
    expect(networkAxis(history, 326, 177).ticks.map(formatSpeedTick)).toEqual(["0", "183 B/s", "365 B/s"])
  })
})
