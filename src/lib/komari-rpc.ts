import { isAuthorizationError, rpcCall } from "@/lib/rpc2"
import { QueryCache } from "@/lib/query-cache"
import type {
  KomariLatestStatus,
  KomariNode,
  KomariPublicInfo,
  PingChartData,
  PingChartPoint,
  PingChartTask,
  PingMetricStat,
  PingMetricStatsResponse,
  PublicPingTask,
  QueryMetricsResponse,
  ServerInfo,
  TrafficMode,
  TrafficLimitType,
} from "@/types/komari"

const PING_LATENCY_METRIC = "ping.latency_ms"
const PING_LOSS_METRIC = "ping.loss"
const RAW_METRIC_WINDOW_HOURS = 10 / 60

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : ""
}

function asNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0
}

function asBoolean(value: unknown): boolean {
  return value === true
}

function cycleMode(value: unknown): TrafficMode | undefined {
  switch (value) {
    case "agent": case "monthly": case "fixed_days": case "manual": return value
  }
}

function limitType(value: unknown): TrafficLimitType {
  const type = asString(value).toLowerCase()
  switch (type) {
    case "up": case "down": case "min": case "max": return type
    default: return "sum"
  }
}

function timestamp(value: unknown): string | undefined {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) ? value : undefined
}

function normalizeNode(value: unknown, fallbackUuid: string): KomariNode | null {
  if (!isRecord(value)) return null
  const uuid = asString(value.uuid) || fallbackUuid
  if (!uuid) return null

  return {
    uuid,
    name: asString(value.name) || uuid,
    cpu_name: asString(value.cpu_name),
    virtualization: asString(value.virtualization),
    arch: asString(value.arch),
    cpu_cores: asNumber(value.cpu_cores),
    os: asString(value.os),
    kernel_version: asString(value.kernel_version),
    gpu_name: asString(value.gpu_name),
    region: asString(value.region),
    public_remark: asString(value.public_remark) || undefined,
    mem_total: asNumber(value.mem_total),
    swap_total: asNumber(value.swap_total),
    disk_total: asNumber(value.disk_total),
    traffic_limit: Math.max(0, asNumber(value.traffic_limit)),
    traffic_limit_type: limitType(value.traffic_limit_type),
    weight: asNumber(value.weight),
    group: asString(value.group),
    tags: asString(value.tags),
    hidden: asBoolean(value.hidden),
    version: asString(value.version),
  }
}

export function normalizeNodes(value: unknown): KomariNode[] {
  if (!isRecord(value)) throw new Error("Invalid common:getNodes result")

  return Object.entries(value)
    .map(([uuid, node]) => normalizeNode(node, uuid))
    .filter((node): node is KomariNode => node !== null)
}

function normalizeLatestStatus(value: unknown, fallbackUuid: string): KomariLatestStatus | null {
  if (!isRecord(value)) return null
  const client = asString(value.client) || fallbackUuid
  if (!client) return null

  return {
    client,
    time: asString(value.time),
    cpu: asNumber(value.cpu),
    ram: asNumber(value.ram),
    ram_total: asNumber(value.ram_total),
    swap: asNumber(value.swap),
    swap_total: asNumber(value.swap_total),
    load: asNumber(value.load),
    load5: asNumber(value.load5),
    load15: asNumber(value.load15),
    disk: asNumber(value.disk),
    disk_total: asNumber(value.disk_total),
    net_in: Math.max(0, asNumber(value.net_in)),
    net_out: Math.max(0, asNumber(value.net_out)),
    // These are the ledger's effective totals. Recent reports contain raw agent counters.
    net_total_up: Math.max(0, asNumber(value.net_total_up)),
    net_total_down: Math.max(0, asNumber(value.net_total_down)),
    traffic_cycle_mode: cycleMode(value.traffic_cycle_mode),
    traffic_cycle_start: timestamp(value.traffic_cycle_start),
    traffic_cycle_end: timestamp(value.traffic_cycle_end),
    traffic_calibrated: asBoolean(value.traffic_calibrated),
    process: asNumber(value.process),
    connections: asNumber(value.connections),
    connections_udp: asNumber(value.connections_udp),
    online: asBoolean(value.online),
    uptime: asNumber(value.uptime),
  }
}

export function normalizeLatestStatuses(value: unknown): Record<string, KomariLatestStatus> {
  if (!isRecord(value)) throw new Error("Invalid common:getNodesLatestStatus result")

  const statuses: Record<string, KomariLatestStatus> = {}
  for (const [uuid, status] of Object.entries(value)) {
    const normalized = normalizeLatestStatus(status, uuid)
    if (normalized) statuses[uuid] = normalized
  }
  return statuses
}

export function normalizeServer(node: KomariNode, latest?: KomariLatestStatus): ServerInfo {
  const udpConnections = asNumber(latest?.connections_udp)
  const totalConnections = asNumber(latest?.connections)

  return {
    uuid: node.uuid,
    name: node.name,
    online: latest?.online === true,
    group: node.group,
    tags: node.tags,
    weight: node.weight,
    hidden: node.hidden,
    region: node.region,
    public_remark: node.public_remark,
    traffic: {
      mode: latest?.traffic_cycle_mode,
      start: latest?.traffic_cycle_start,
      end: latest?.traffic_cycle_end,
      calibrated: latest?.traffic_calibrated ?? false,
      limit: node.traffic_limit,
      limitType: node.traffic_limit_type,
    },
    host: {
      os: node.os,
      kernel: node.kernel_version,
      cpu: node.cpu_name,
      cpuCores: node.cpu_cores,
      gpu: node.gpu_name,
      arch: node.arch,
      virtualization: node.virtualization,
      memTotal: latest?.ram_total || node.mem_total,
      swapTotal: latest?.swap_total || node.swap_total,
      diskTotal: latest?.disk_total || node.disk_total,
    },
    status: {
      cpu: asNumber(latest?.cpu),
      memUsed: asNumber(latest?.ram),
      swapUsed: asNumber(latest?.swap),
      diskUsed: asNumber(latest?.disk),
      netInSpeed: latest?.online ? latest.net_in : 0,
      netOutSpeed: latest?.online ? latest.net_out : 0,
      netInTransfer: asNumber(latest?.net_total_down),
      netOutTransfer: asNumber(latest?.net_total_up),
      uptime: asNumber(latest?.uptime),
      load1: asNumber(latest?.load),
      load5: asNumber(latest?.load5),
      load15: asNumber(latest?.load15),
      tcpConn: Math.max(0, totalConnections - udpConnections),
      udpConn: udpConnections,
      process: asNumber(latest?.process),
    },
    updatedAt: latest?.time ?? "",
    version: node.version,
  }
}

export async function fetchNodes(signal?: AbortSignal): Promise<KomariNode[]> {
  const result = await rpcCall<undefined, unknown>("common:getNodes", undefined, { signal })
  return normalizeNodes(result)
}

export async function fetchLatestStatuses(signal?: AbortSignal): Promise<Record<string, KomariLatestStatus>> {
  const result = await rpcCall<undefined, unknown>("common:getNodesLatestStatus", undefined, { signal })
  return normalizeLatestStatuses(result)
}

export interface NetworkSpeedSample {
  timestamp: number
  up: number | null
  down: number | null
  raw?: true
}

const NETWORK_IN_METRIC = "net.in.rate"
const NETWORK_OUT_METRIC = "net.out.rate"
const networkCache = new QueryCache<NetworkSpeedSample[]>(30_000, 16, (samples) => samples.length > 0)
const pingCache = new QueryCache<PingChartData>(5 * 60_000, 16, (data) => data.points.length > 0)

export function clearHistoryCaches() {
  networkCache.clear()
  pingCache.clear()
}

export function getCachedPingChartData(uuid: string, hours = 24) {
  return pingCache.peek(`${uuid}:${hours}`)
}

export function updateCachedPingChartData(uuid: string, data: PingChartData, hours = 24) {
  pingCache.update(`${uuid}:${hours}`, data)
}

export function buildNetworkMetricHistory(value: unknown, uuid: string): NetworkSpeedSample[] {
  if (!isRecord(value) || !Array.isArray(value.series)) return []
  const points = new Map<number, NetworkSpeedSample>()
  for (const series of value.series) {
    if (!isRecord(series) || series.entity_id !== uuid || !Array.isArray(series.points)) continue
    const key = series.metric_key
    if (key !== NETWORK_IN_METRIC && key !== NETWORK_OUT_METRIC) continue
    for (const point of series.points) {
      if (!isRecord(point) || typeof point.value !== "number" || !Number.isFinite(point.value) || point.value < 0) continue
      const timestamp = Date.parse(asString(point.time))
      if (!Number.isFinite(timestamp)) continue
      const sample = points.get(timestamp) ?? { timestamp, up: null, down: null }
      if (key === NETWORK_OUT_METRIC) sample.up = point.value
      else sample.down = point.value
      points.set(timestamp, sample)
    }
  }
  return [...points.values()].sort((a, b) => a.timestamp - b.timestamp)
}

export function fetchNetworkMetricHistory(uuid: string, signal?: AbortSignal): Promise<NetworkSpeedSample[]> {
  return networkCache.load(uuid, (sharedSignal) => loadNetworkMetricHistory(uuid, sharedSignal), signal)
}

async function loadNetworkMetricHistory(uuid: string, signal: AbortSignal): Promise<NetworkSpeedSample[]> {
  const [history, recent] = await Promise.all([0.25, RAW_METRIC_WINDOW_HOURS].map((hours) =>
    rpcCall<Record<string, unknown>, QueryMetricsResponse>("public:queryMetrics", {
      metric_keys: [NETWORK_IN_METRIC, NETWORK_OUT_METRIC],
      entity_id: uuid,
      hours,
      max_points: 1000,
      aggregation: "max",
      fill_empty: false,
    }, { signal, timeout: 30000 })))
  const raw = buildNetworkMetricHistory(recent, uuid).map((sample) => ({ ...sample, raw: true as const }))
  const firstRawTime = raw[0]?.timestamp ?? Infinity
  return [...buildNetworkMetricHistory(history, uuid).filter((sample) => sample.timestamp < firstRawTime), ...raw]
}

export function buildRecentNetworkHistory(value: unknown, uuid: string): NetworkSpeedSample[] {
  if (!isRecord(value) || !Array.isArray(value.records)) throw new Error("Invalid common:getNodeRecentStatus result")
  const samples = value.records.flatMap((entry): NetworkSpeedSample[] => {
    if (!isRecord(entry) || entry.client !== uuid) return []
    const up = entry.net_out
    const down = entry.net_in
    const timestamp = Date.parse(asString(entry.time))
    if (!Number.isFinite(timestamp) || typeof up !== "number" || !Number.isFinite(up) || up < 0 || typeof down !== "number" || !Number.isFinite(down) || down < 0) return []
    return [{ timestamp, up, down }]
  })
  return [...new Map(samples.map((sample) => [sample.timestamp, sample])).values()]
    .sort((a, b) => a.timestamp - b.timestamp).slice(-30)
}

export async function fetchRecentNetworkData(
  nodes: readonly KomariNode[],
  statuses: Record<string, KomariLatestStatus>,
  signal?: AbortSignal,
): Promise<{ statuses: Record<string, KomariLatestStatus>; history: Record<string, NetworkSpeedSample[]> }> {
  const readings = await Promise.all(nodes.map(async (node) => {
    if (!statuses[node.uuid]?.online) return null
    try {
      const result = await rpcCall<{ uuid: string }, unknown>("common:getNodeRecentStatus", { uuid: node.uuid }, { signal })
      const samples = buildRecentNetworkHistory(result, node.uuid)
      return samples.length > 0 ? { uuid: node.uuid, samples } : null
    } catch (error) {
      if (signal?.aborted || isAuthorizationError(error)) throw error
      return null
    }
  }))

  const result = { ...statuses }
  const history: Record<string, NetworkSpeedSample[]> = {}
  for (const reading of readings) {
    if (!reading) continue
    const latest = reading.samples[reading.samples.length - 1]
    const rpcTimestamp = Date.parse(result[reading.uuid]?.time ?? "")
    if (!Number.isFinite(rpcTimestamp) || latest.timestamp > rpcTimestamp) {
      result[reading.uuid] = {
        ...result[reading.uuid],
        net_out: latest.up ?? result[reading.uuid].net_out,
        net_in: latest.down ?? result[reading.uuid].net_in,
      }
    }
    history[reading.uuid] = reading.samples
  }
  return { statuses: result, history }
}

export async function fetchPublicInfo(signal?: AbortSignal): Promise<KomariPublicInfo> {
  const result = await rpcCall<undefined, unknown>("common:getPublicInfo", undefined, { signal })
  if (!isRecord(result)) throw new Error("Invalid common:getPublicInfo result")

  return {
    sitename: asString(result.sitename),
    description: asString(result.description),
    theme_settings: isRecord(result.theme_settings) ? result.theme_settings : null,
  }
}

function nonNegative(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined
}

function pingStats(uuid: string, response: unknown): Map<string, PingMetricStat> {
  const stats = new Map<string, PingMetricStat>()
  if (!isRecord(response) || !Array.isArray(response.stats)) return stats
  for (const stat of response.stats) {
    if (!isRecord(stat) || stat.entity_id !== uuid) continue
    const id = asString(stat.task_id).trim()
    if (!/^\d+$/.test(id)) continue
    const loss = nonNegative(stat.loss)
    const valid = nonNegative(stat.valid)
    const total = nonNegative(stat.total)
    stats.set(id, {
      entity_id: uuid, task_id: id, name: asString(stat.name).trim() || undefined,
      interval: nonNegative(stat.interval), valid, total,
      loss: loss !== undefined && loss <= 100 && total !== 0 ? loss : undefined,
      loss_approximate: stat.loss_approximate === true,
      min: nonNegative(stat.min),
      max: nonNegative(stat.max),
      latest: nonNegative(stat.latest),
    })
  }
  return stats
}

function pingPoints(uuid: string, response: unknown): PingChartPoint[] {
  if (!isRecord(response) || !Array.isArray(response.series)) return []
  const groups = new Map<string, Map<number, PingChartPoint>>()
  for (const series of response.series) {
    if (!isRecord(series) || series.entity_id !== uuid || !Array.isArray(series.points)) continue
    const key = series.metric_key
    if (key !== PING_LATENCY_METRIC && key !== PING_LOSS_METRIC) continue
    const seriesId = isRecord(series.tags) ? asString(series.tags.task_id).trim() : ""
    for (const point of series.points) {
      if (!isRecord(point)) continue
      const taskId = (isRecord(point.tags) && asString(point.tags.task_id).trim()) || seriesId
      const time = asString(point.time)
      const at = Date.parse(time)
      if (!/^\d+$/.test(taskId) || !Number.isFinite(at)) continue
      let group = groups.get(taskId)
      if (!group) {
        group = new Map()
        groups.set(taskId, group)
      }
      const sample = group.get(at) ?? { taskId, time, value: null, loss: null }
      const reading = nonNegative(point.value)
      if (key === PING_LOSS_METRIC) {
        if (reading !== undefined && reading <= 1) sample.loss = reading * 100
      } else {
        sample.value = reading ?? null
        if (point.value === -1 && sample.loss === null) sample.loss = 100
      }
      group.set(at, sample)
    }
  }

  // Discard fill_empty range boundaries per series, not gaps or actual loss records.
  const points: PingChartPoint[] = []
  for (const group of groups.values()) {
    const samples = [...group.entries()].sort(([a], [b]) => a - b)
    const first = samples.findIndex(([, p]) => p.value !== null || p.loss !== null)
    if (first < 0) continue
    let last = samples.length - 1
    while (last > first && samples[last][1].value === null && samples[last][1].loss === null) last--
    for (let i = first; i <= last; i++) {
      const sample = samples[i][1]
      if (sample.loss === 100) sample.value = null
      points.push(sample)
    }
  }
  return points.sort((a, b) => Date.parse(a.time) - Date.parse(b.time) || Number(a.taskId) - Number(b.taskId))
}

type PingMetadata = Pick<PingChartTask, "name" | "weight" | "interval">

function chartTasks(points: PingChartPoint[], metadata: Map<string, PingMetadata>, stats: Map<string, PingMetricStat>): PingChartTask[] {
  const ids = new Set(points.map((point) => point.taskId))
  return Array.from(ids, (id) => {
    const task = metadata.get(id)
    const stat = stats.get(id)
    return {
      id,
      weight: task?.weight ?? 0,
      name: task?.name || stat?.name || `Ping ${id}`,
      interval: task?.interval || stat?.interval || 0,
      loss: stat?.loss, loss_approximate: stat?.loss_approximate,
      total: stat?.total, valid: stat?.valid,
      min: stat?.min, max: stat?.max, latest: stat?.latest,
    }
  }).sort((a, b) => a.weight - b.weight || Number(a.id) - Number(b.id))
}

function pingMetadata(tasksValue: unknown) {
  const metadata = new Map<string, PingMetadata>()
  if (Array.isArray(tasksValue)) {
    for (const task of tasksValue) {
      if (!isRecord(task) || !Number.isSafeInteger(task.id) || asNumber(task.id) <= 0) continue
      metadata.set(String(task.id), {
        name: asString(task.name).trim(), weight: asNumber(task.weight), interval: asNumber(task.interval),
      })
    }
  }
  return metadata
}

export function buildPingChartData(uuid: string, tasksValue: unknown, metricsValue: unknown, statsValue: unknown, recent?: unknown): PingChartData {
  const history = pingPoints(uuid, metricsValue)
  const points = recent ? mergePingPoints(history, pingPoints(uuid, recent), true) : history
  return { points, tasks: chartTasks(points, pingMetadata(tasksValue), pingStats(uuid, statsValue)) }
}

export function mergePingPoints(base: readonly PingChartPoint[], overlay: readonly PingChartPoint[], replaceTail = false, cutoff = -Infinity): PingChartPoint[] {
  const firstOverlay = new Map<string, number>()
  for (const point of overlay) {
    const time = Date.parse(point.time)
    if (!Number.isFinite(time)) continue
    firstOverlay.set(point.taskId, Math.min(firstOverlay.get(point.taskId) ?? time, time))
  }
  const merged = new Map<string, PingChartPoint>()
  for (const point of base) {
    const time = Date.parse(point.time)
    if (!Number.isFinite(time) || time < cutoff || (replaceTail && time >= (firstOverlay.get(point.taskId) ?? Infinity))) continue
    merged.set(`${point.taskId}:${time}`, point)
  }
  for (const point of overlay) {
    const time = Date.parse(point.time)
    if (Number.isFinite(time) && time >= cutoff) merged.set(`${point.taskId}:${time}`, point)
  }
  return [...merged.values()].sort((a, b) => Date.parse(a.time) - Date.parse(b.time) || Number(a.taskId) - Number(b.taskId))
}

async function fetchPingMetrics(uuid: string, hours: number, signal?: AbortSignal): Promise<QueryMetricsResponse> {
  const result = await rpcCall<Record<string, unknown>, QueryMetricsResponse>("public:queryMetrics", {
    metric_keys: [PING_LATENCY_METRIC, PING_LOSS_METRIC],
    entity_id: uuid,
    hours,
    max_points: 2000,
    aggregation: "avg",
    // Keep real -1 loss samples. Synthetic gaps inferred from bursty raw data
    // can otherwise split every normal report once the cadence changes.
    fill_empty: hours > RAW_METRIC_WINDOW_HOURS,
  }, { signal, timeout: 30000 })
  if (!isRecord(result) || !Array.isArray(result.series)) throw new Error("Invalid public:queryMetrics result")
  return result
}

export async function fetchRecentPingChartPoints(uuid: string, hours: number, signal?: AbortSignal): Promise<PingChartPoint[]> {
  const metrics = await fetchPingMetrics(uuid, Math.min(hours, RAW_METRIC_WINDOW_HOURS), signal)
  return pingPoints(uuid, metrics)
}

async function fetchPingMetricStats(uuid: string, hours: number, signal?: AbortSignal): Promise<PingMetricStatsResponse> {
  const response = await rpcCall<Record<string, unknown>, PingMetricStatsResponse>("public:getPingMetricStats", {
    entity_id: uuid, hours, max_points: 2000,
  }, { signal, timeout: 30000 })
  if (!isRecord(response) || !Array.isArray(response.stats)) throw new Error("Invalid public:getPingMetricStats result")
  return response
}

export async function refreshPingChartData(uuid: string, current: PingChartData, hours: number, signal: AbortSignal): Promise<PingChartData> {
  const [recent, response] = await Promise.all([
    fetchRecentPingChartPoints(uuid, hours, signal),
    fetchPingMetricStats(uuid, hours, signal),
  ])
  const metadata = new Map(current.tasks.map((task) => [task.id, task]))
  if (recent.some((point) => !metadata.has(point.taskId))) {
    return fetchPingChartData(uuid, hours, signal, true)
  }
  const points = mergePingPoints(current.points, recent, false, Date.now() - hours * 3_600_000)
  return { points, tasks: chartTasks(points, metadata, pingStats(uuid, response)) }
}

export function fetchPingChartData(uuid: string, hours = 24, signal?: AbortSignal, force = false): Promise<PingChartData> {
  return pingCache.load(`${uuid}:${hours}`, (sharedSignal) => loadPingChartData(uuid, hours, sharedSignal), signal, force)
}

async function loadPingChartData(uuid: string, hours: number, signal: AbortSignal): Promise<PingChartData> {
  const [tasks, metrics, stats, recent] = await Promise.all([
    rpcCall<undefined, PublicPingTask[]>("public:getPublicPingTasks", undefined, { signal }),
    fetchPingMetrics(uuid, hours, signal),
    fetchPingMetricStats(uuid, hours, signal),
    // Longer queries use rollups; overlay the exact ten-minute memory window.
    hours > RAW_METRIC_WINDOW_HOURS ? fetchPingMetrics(uuid, RAW_METRIC_WINDOW_HOURS, signal) : Promise.resolve({ series: [] }),
  ])

  return buildPingChartData(uuid, tasks, metrics, stats, recent)
}
