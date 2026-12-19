import type { ServerInfo, TrafficLimitType } from "@/types/komari"
import { formatDateTime } from "./utils"

const KB = 1024
const MB = KB ** 2
const GB = KB ** 3
const TB = KB ** 4

// Komari reports bytes/s. Keep that precision through aggregation and plotting.
function speedUnit(bytes: number) {
  if (bytes >= GB) return { value: bytes / GB, unit: "GB/s" }
  if (bytes >= MB) return { value: bytes / MB, unit: "MB/s" }
  if (bytes >= KB) return { value: bytes / KB, unit: "KB/s" }
  return { value: bytes, unit: "B/s" }
}

export function formatSpeed(bytes: number | null): string {
  if (bytes === null) return "--"
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B/s"
  const { value, unit } = speedUnit(bytes)
  const digits = bytes < KB ? 0 : bytes < MB && value > 99.99 ? 1 : 2
  return `${value.toFixed(digits)} ${unit}`
}

export function formatSpeedTick(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0"
  const { value, unit } = speedUnit(bytes)
  return `${value.toFixed(value >= 100 ? 0 : 1)} ${unit}`
}

export function formatTraffic(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 GB"
  const amount = (value: number) => value.toFixed(value >= 10 ? 1 : 2)
  if (bytes >= TB) return `${amount(bytes / TB)} TB`
  const gb = amount(bytes / GB)
  if (gb !== "0.00") return `${gb} GB`
  const mb = amount(bytes / MB)
  return mb === "0.00" ? "<0.01 MB" : `${mb} MB`
}

export function quotaUsed(up: number, down: number, type: TrafficLimitType): number {
  switch (type) {
    case "up": return up
    case "down": return down
    case "max": return Math.max(up, down)
    case "min": return Math.min(up, down)
    case "sum": return up + down
  }
}

export function trafficDetails(server: ServerInfo, t: (section: string, key: string) => string) {
  const { mode, calibrated, start, end, limit, limitType } = server.traffic
  const period = [start, end].map((date) => date && formatDateTime(new Date(date))).filter(Boolean).join(" → ")
  const source = [mode && t("Traffic", mode), calibrated && t("Traffic", "calibrated")].filter(Boolean).join(" · ")
  const used = quotaUsed(server.status.netOutTransfer, server.status.netInTransfer, limitType)
  const quota = limit > 0 && !!server.updatedAt
    ? `${formatTraffic(used)} / ${formatTraffic(limit)} (${(used / limit * 100).toFixed(2)}%)`
    : undefined
  const quotaLabel = quota ? `${t("Traffic", "quota")} · ${t("Traffic", limitType)}` : undefined
  const title = [source, period, quota && `${quotaLabel}: ${quota}`].filter(Boolean).join("\n")
  return { source, period, quota, quotaLabel, title: title || undefined }
}
