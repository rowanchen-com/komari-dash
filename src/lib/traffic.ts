import type { ServerInfo, TrafficLimitType } from "@/types/komari"
import { formatBytes, formatDateTime } from "./utils"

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
    ? `${formatBytes(used)} / ${formatBytes(limit)} (${(used / limit * 100).toFixed(2)}%)`
    : undefined
  const quotaLabel = quota ? `${t("Traffic", "quota")} · ${t("Traffic", limitType)}` : undefined
  const title = [source, period, quota && `${quotaLabel}: ${quota}`].filter(Boolean).join("\n")
  return { source, period, quota, quotaLabel, title: title || undefined }
}
