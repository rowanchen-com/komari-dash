import type { PingChartData, PingChartTask } from "@/types/komari"

export interface PingDisplayPoint {
  created_at: number
  [key: string]: number | null
}

export const pingDataKey = (taskId: string) => `ping_${taskId}`

export function groupPingPoints(data: PingChartData) {
  const byTask = new Map<string, PingDisplayPoint[]>()
  const merged = new Map<number, PingDisplayPoint>()
  for (const task of data.tasks) byTask.set(task.id, [])
  for (const point of data.points) {
    const time = Date.parse(point.time)
    const samples = byTask.get(point.taskId)
    if (!samples || !Number.isFinite(time)) continue
    samples.push({ created_at: time, avg_delay: point.value, packet_loss: point.loss })
    const row: PingDisplayPoint = merged.get(time) ?? { created_at: time }
    row[pingDataKey(point.taskId)] = point.value
    merged.set(time, row)
  }
  return { byTask, all: [...merged.values()] }
}

export function pingSummary(task: PingChartTask, samples: readonly PingDisplayPoint[]) {
  const noDelay = task.valid === 0 || task.loss === 100
  let latest = noDelay ? undefined : task.latest
  let min = noDelay ? undefined : task.min
  let max = noDelay ? undefined : task.max
  if (!noDelay && (latest === undefined || min === undefined || max === undefined)) {
    for (const { avg_delay: delay } of samples) {
      if (delay == null) continue
      if (task.latest === undefined) latest = delay
      if (task.min === undefined) min = Math.min(min ?? delay, delay)
      if (task.max === undefined) max = Math.max(max ?? delay, delay)
    }
  }
  return {
    latest: latest === undefined ? "--" : `${latest.toFixed(2)}ms`,
    min: min?.toFixed(0) ?? "--",
    max: max?.toFixed(0) ?? "--",
    loss: task.loss === undefined ? "--" : `${task.loss_approximate ? "≈" : ""}${task.loss.toFixed(2)} %`,
  }
}

export function getPingChartTicks(data: readonly PingDisplayPoint[]): number[] {
  if (data.length === 0) return []
  const hours = (data[data.length - 1].created_at - data[0].created_at) / 3_600_000
  return data.flatMap((point, index) => {
    if (data.length < 6) return index === 0 || index === data.length - 1 ? [point.created_at] : []
    const date = new Date(point.created_at)
    if (hours <= 12) {
      return index === 0 || index === data.length - 1 || date.getMinutes() === 0 ? [point.created_at] : []
    }
    // Komari's rollup starts on an exact hour; avoid repeating that edge label.
    return index > 0 && date.getMinutes() === 0 && date.getHours() % 2 === 0 ? [point.created_at] : []
  })
}

export function smoothPingChartData<T extends PingDisplayPoint>(
  data: readonly T[],
  activeChart: string,
  taskIds: readonly string[],
): T[] {
  const windowSize = 11
  const alpha = 0.3

  const getMedian = (arr: number[]) => {
    const sorted = [...arr].sort((a, b) => a - b)
    const mid = Math.floor(sorted.length / 2)
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  }

  const processValues = (values: number[]) => {
    if (values.length === 0) return null
    const median = getMedian(values)
    const deviations = values.map((value) => Math.abs(value - median))
    const medianDeviation = getMedian(deviations) * 1.4826
    const validValues = values.filter((value) => Math.abs(value - median) <= 3 * medianDeviation && value <= median * 3)
    if (validValues.length === 0) return median
    let ewma = validValues[0]
    for (let i = 1; i < validValues.length; i++) {
      ewma = alpha * validValues[i] + (1 - alpha) * ewma
    }
    return ewma
  }

  const keys = activeChart === "All" ? taskIds.map(pingDataKey) : ["avg_delay"]
  const windows = new Map<string, number[]>()
  const ewmaHistory = new Map<string, number>()
  return data.map((point) => {
    const smoothed: PingDisplayPoint = { ...point }
    for (const key of keys) {
      // An absent key belongs to another task; an explicit null breaks this series.
      if (!(key in point)) continue
      const value = point[key]
      if (value === null) {
        windows.delete(key)
        ewmaHistory.delete(key)
        continue
      }
      const values = windows.get(key) ?? []
      values.push(value)
      windows.set(key, values)
      if (values.length < windowSize) continue
      if (values.length > windowSize) values.shift()
      const processed = processValues(values)
      if (processed === null) continue
      const previous = ewmaHistory.get(key)
      const next = previous === undefined ? processed : alpha * processed + (1 - alpha) * previous
      ewmaHistory.set(key, next)
      smoothed[key] = next
    }
    return smoothed as T
  })
}
