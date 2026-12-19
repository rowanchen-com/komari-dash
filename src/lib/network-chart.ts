import type { NetworkSpeedSample } from "@/lib/komari-rpc"

const NETWORK_HISTORY_WINDOW_MS = 15 * 60 * 1000

export function mergeNetworkHistories(
  previous: Record<string, NetworkSpeedSample[]>,
  incoming: Record<string, NetworkSpeedSample[]>,
  now: number,
): Record<string, NetworkSpeedSample[]> {
  const cutoff = now - NETWORK_HISTORY_WINDOW_MS
  const result: Record<string, NetworkSpeedSample[]> = {}
  for (const uuid of new Set([...Object.keys(previous), ...Object.keys(incoming)])) {
    const samples = new Map<number, NetworkSpeedSample>()
    for (const sample of previous[uuid] ?? []) {
      if (sample.timestamp >= cutoff) samples.set(sample.timestamp, sample)
    }
    for (const sample of incoming[uuid] ?? []) {
      if (sample.timestamp >= cutoff) samples.set(sample.timestamp, sample)
    }
    if (samples.size > 0) {
      result[uuid] = [...samples.values()].sort((a, b) => a.timestamp - b.timestamp)
    }
  }
  return result
}

export function combineNetworkHistory(
  metricHistory: readonly NetworkSpeedSample[],
  liveHistory: readonly NetworkSpeedSample[],
  now: number,
): NetworkSpeedSample[] {
  const firstLiveTimestamp = liveHistory[0]?.timestamp ?? Infinity
  return mergeNetworkHistories(
    { server: metricHistory.filter((sample) => sample.raw || sample.timestamp < firstLiveTimestamp) },
    { server: [...liveHistory] },
    now,
  ).server ?? []
}

export function networkAxis(samples: readonly NetworkSpeedSample[], upload: number, download: number) {
  const peak = samples.reduce((max, sample) => Math.max(max, sample.up ?? 0, sample.down ?? 0), Math.max(1, upload, download))
  const top = peak * 1.12
  return { top, ticks: [0, top / 2, top] }
}
