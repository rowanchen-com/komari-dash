import { useEffect, useState } from "react"
import {
  clearHistoryCaches, fetchPingChartData, getCachedPingChartData, refreshPingChartData, updateCachedPingChartData,
} from "@/lib/komari-rpc"
import { getRetryDelay, isAuthorizationError } from "@/lib/rpc2"
import type { PingChartData } from "@/types/komari"

const POLL_MS = 15_000
const HOURS = 24

export function usePingChart(uuid: string) {
  const [data, setData] = useState<PingChartData | undefined>(() => getCachedPingChartData(uuid, HOURS))
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    let timer: ReturnType<typeof setTimeout> | undefined
    let refreshing = false
    let failures = 0
    const visible = () => document.visibilityState !== "hidden"
    const load = async () => {
      if (refreshing || signal.aborted || !visible()) return
      refreshing = true
      clearTimeout(timer)
      let nextDelay: number | null = POLL_MS
      try {
        // Incremental updates keep the original cache expiry; the next miss reloads 24h.
        const current = getCachedPingChartData(uuid, HOURS)
        const next = current?.points.length
          ? await refreshPingChartData(uuid, current, HOURS, signal)
          : await fetchPingChartData(uuid, HOURS, signal)
        if (signal.aborted) return
        if (current) updateCachedPingChartData(uuid, next, HOURS)
        setData(next)
        setFailed(false)
        failures = 0
      } catch (error) {
        if (signal.aborted) return
        nextDelay = getRetryDelay(error, ++failures, POLL_MS)
        if (isAuthorizationError(error)) {
          clearHistoryCaches()
          setData(undefined)
        }
        setFailed(true)
      } finally {
        refreshing = false
        if (!signal.aborted && visible() && nextDelay !== null) timer = setTimeout(load, nextDelay)
      }
    }
    const resume = () => {
      clearTimeout(timer)
      if (visible()) void load()
    }
    document.addEventListener("visibilitychange", resume)
    window.addEventListener("focus", resume)
    void load()
    return () => {
      controller.abort()
      clearTimeout(timer)
      document.removeEventListener("visibilitychange", resume)
      window.removeEventListener("focus", resume)
    }
  }, [uuid])

  return { data, failed }
}
