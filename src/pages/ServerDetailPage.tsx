import { useParams, useLocation, useNavigate } from "react-router"
import { useServerData, type ServerDataWithTimestamp } from "@/context/server-data-context"
import { useEffect, useRef, useState, useCallback, useMemo, Component, type ReactNode, type PointerEvent } from "react"
import countries from "i18n-iso-countries"
import enLocale from "i18n-iso-countries/langs/en.json"
import ServerFlag from "@/components/ServerFlag"
import { BackIcon } from "@/components/Icon"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent } from "@/components/ui/chart"
import { Badge } from "@/components/ui/badge"
import { Loader } from "@/components/Loader"
import AnimatedCircularProgressBar from "@/components/ui/animated-circular-progress-bar"
import { Label } from "@/components/ui/label"
import { SwitchUI } from "@/components/ui/switch-ui"
import { Progress } from "@/components/ui/progress"
import { cn, formatBytes, formatUptime, formatRelativeTime, formatDateTime, getMemPercent, getDiskPercent, getSwapPercent, isEmojiFlag, getCountryCode } from "@/lib/utils"
import { combineNetworkHistory, networkAxis } from "@/lib/network-chart"
import { getPingChartTicks, groupPingPoints, pingDataKey, pingSummary, smoothPingChartData } from "@/lib/ping-chart"
import { usePingChart } from "@/hooks/usePingChart"
import { getServerHistory } from "@/lib/server-history"
import { formatSpeed, formatSpeedTick, formatTraffic, trafficDetails } from "@/lib/traffic"
import { useLocale } from "@/context/locale-context"
import type { PingChartData, ServerInfo } from "@/types/komari"
import { clearHistoryCaches, fetchNetworkMetricHistory, type NetworkSpeedSample } from "@/lib/komari-rpc"
import { getRetryDelay, isAuthorizationError } from "@/lib/rpc2"
import { Area, AreaChart, CartesianGrid, Line, LineChart, LineDrawShape, ComposedChart, XAxis, YAxis, ReferenceLine, ReferenceDot, usePlotArea, useXAxisInverseDataSnapScale, type LineDrawShapeProps } from "recharts"

countries.registerLocale(enLocale)
const isPageVisible = () => document.visibilityState !== "hidden"

// Function to get country name, handling both country codes and emoji flags
function getCountryDisplayName(countryCode: string): string {
  if (isEmojiFlag(countryCode)) {
    // Convert emoji to country code for name lookup
    const convertedCode = getCountryCode(countryCode)
    if (convertedCode) {
      return countries.getName(convertedCode, "en") || ""
    }
    return ""
  }
  return countries.getName(countryCode, "en") || ""
}

export default function ServerDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { state } = useLocation()
  const { data, error, isLoading, history, networkHistory } = useServerData()
  const { t, locale } = useLocale()
  const [currentTab, setCurrentTab] = useState<"Detail" | "Network">("Detail")

  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }) }, [])

  const server = data?.servers.find((s) => s.uuid === id)

  const goBack = () => {
    if (state?.fromOverview) {
      navigate(-1)
    } else {
      navigate("/", { replace: true })
    }
  }

  if (error) {
    return (
      <div className="mx-auto w-full max-w-5xl">
        <p className="font-medium text-sm opacity-40">{t("ServerDetail", "error")}</p>
      </div>
    )
  }

  if (!server && !isLoading) {
    return (
      <div className="mx-auto w-full max-w-5xl">
        <p className="font-medium text-sm opacity-40">Server not found</p>
      </div>
    )
  }

  if (!server) {
    return (
      <div className="mx-auto flex w-full max-w-5xl items-center justify-center py-20">
        <Loader visible />
      </div>
    )
  }

  const traffic = trafficDetails(server, t)
  return (
    <div className="km-page-instance mx-auto grid w-full min-w-0 max-w-5xl gap-2">
      {/* Header */}
      <div
        onClick={goBack}
        className="flex flex-none cursor-pointer items-center gap-0.5 break-all font-semibold text-xl leading-none tracking-tight transition-opacity duration-300 hover:opacity-50"
      >
        <BackIcon />
        {server.name}
      </div>

      {/* Info row 1: status, uptime, arch, mem, disk, region */}
      <section className="mt-3 flex flex-wrap gap-2">
        <InfoCard label={t("ServerDetail", "status")}>
          <Badge className={cn("-mt-[0.3px] w-fit rounded-[6px] px-1 py-0 text-[9px] dark:text-white", server.online ? "bg-green-800" : "bg-red-600")}>
            {server.online ? t("ServerDetail", "Online") : t("ServerDetail", "Offline")}
          </Badge>
        </InfoCard>
        <InfoCard label={t("ServerDetail", "Uptime")}>
          <div className="text-xs">{formatUptime(server.status.uptime, t)}</div>
        </InfoCard>
        {server.version && <InfoCard label={t("ServerDetail", "Version")}><div className="text-xs">{server.version}</div></InfoCard>}
        {server.host.arch && <InfoCard label={t("ServerDetail", "Arch")}><div className="text-xs">{server.host.arch}</div></InfoCard>}
        <InfoCard label={t("ServerDetail", "Mem")}><div className="text-xs">{formatBytes(server.host.memTotal)}</div></InfoCard>
        <InfoCard label={t("ServerDetail", "Disk")}><div className="text-xs">{formatBytes(server.host.diskTotal)}</div></InfoCard>
        {server.region && (
          <InfoCard label={t("ServerDetail", "Region")}>
            <section className="flex items-center gap-1">
              {getCountryDisplayName(server.region) && (
                <div className="text-start text-xs">{getCountryDisplayName(server.region)}</div>
              )}
              <ServerFlag region={server.region} className="text-[11px]" />
            </section>
          </InfoCard>
        )}
      </section>

      {/* Info row 2: system, cpu */}
      {server.host.os && (
        <section className="mt-1 flex flex-wrap gap-2">
          <InfoCard label={t("ServerDetail", "System")}><div className="text-xs">{server.host.os}</div></InfoCard>
          {server.host.cpu && <InfoCard label={t("ServerDetail", "CPU")}><div className="text-xs">{server.host.cpu}</div></InfoCard>}
          {server.host.gpu && server.host.gpu !== "None" && (
            <InfoCard label="GPU">
              <div className="text-xs">{server.host.gpu}</div>
            </InfoCard>
          )}
        </section>
      )}

      {/* Info row 3: load, upload, download */}
      <section className="mt-1 flex flex-wrap gap-2">
        <InfoCard label={t("ServerDetail", "Load")}>
          <div className="text-xs">{server.status.load1.toFixed(2)} / {server.status.load5.toFixed(2)} / {server.status.load15.toFixed(2)}</div>
        </InfoCard>
        <InfoCard label={t("ServerDetail", "Upload")}><div className="text-xs">{formatTraffic(server.status.netOutTransfer)}</div></InfoCard>
        <InfoCard label={t("ServerDetail", "Download")}><div className="text-xs">{formatTraffic(server.status.netInTransfer)}</div></InfoCard>
        {server.traffic.mode && server.traffic.mode !== "agent" && (
          <InfoCard label={t("Traffic", "cycle")}>
            <div className="text-xs">{traffic.source}</div>
            {traffic.period && <div className="text-xs tabular-nums">{traffic.period}</div>}
          </InfoCard>
        )}
        {traffic.quota && traffic.quotaLabel && (
          <InfoCard label={traffic.quotaLabel}><div className="text-xs">{traffic.quota}</div></InfoCard>
        )}
      </section>

      {/* Info row 4: boot time, last active */}
      <section className="mt-1 flex flex-wrap gap-2">
        <InfoCard label={t("ServerDetail", "BootTime")}>
          <div className="text-xs">{server.status.uptime ? formatDateTime(new Date(Date.now() - server.status.uptime * 1000)) : "N/A"}</div>
        </InfoCard>
        {server.updatedAt && (
          <InfoCard label={t("ServerDetail", "LastActive")}>
            <div className="text-xs">{formatDateTime(new Date(server.updatedAt))}</div>
          </InfoCard>
        )}
      </section>

      {/* Summary bar */}
      <ServerDetailSummary server={server} />

      {/* Tab switch */}
      <nav className="my-2 flex w-full items-center">
        <div className="h-px flex-1 bg-border" />
        <div className="flex w-full max-w-50 justify-center">
          <DetailTabSwitch currentTab={currentTab} setCurrentTab={setCurrentTab} locale={locale} />
        </div>
        <div className="h-px flex-1 bg-border" />
      </nav>

      {/* Charts (Detail tab) */}
      {currentTab === "Detail" && (
        <section className="km-load-chart grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          <CpuChart uuid={server.uuid} history={history} server={server} />
          <MemChart uuid={server.uuid} history={history} server={server} />
          <DiskChart uuid={server.uuid} history={history} server={server} />
          <NetworkRealtimeChart key={server.uuid} server={server} recent={networkHistory[server.uuid] ?? []} />
          <ConnRealtimeChart uuid={server.uuid} history={history} />
          <ProcessChart uuid={server.uuid} history={history} server={server} />
        </section>
      )}

      {/* Network tab */}
      {currentTab === "Network" && (
        <NetworkPingErrorBoundary key={server.uuid}>
          <NetworkPingCharts uuid={server.uuid} />
        </NetworkPingErrorBoundary>
      )}
    </div>
  )
}

/* ── Info Card ── */
function InfoCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Card className="border-none bg-transparent shadow-none ring-0">
      <CardContent className="px-1.5 py-1">
        <section className="flex flex-col items-start gap-0.5">
          <p className="text-muted-foreground text-xs">{label}</p>
          {children}
        </section>
      </CardContent>
    </Card>
  )
}

/* ── CPU Chart ── */
function CpuChart({ uuid, history, server }: { uuid: string; history: ServerDataWithTimestamp[]; server: ServerInfo }) {
  const chartData = useMemo(() => getServerHistory(history, uuid)
    .map(({ ts, server }) => ({ ts, v: server.status.cpu })), [history, uuid])

  const current = server.status.cpu

  const chartConfig = { cpu: { label: "CPU" } } satisfies ChartConfig

  return (
    <Card>
      <CardContent className="px-6 py-3">
        <section className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <p className="font-medium text-md">CPU</p>
            <section className="flex items-center gap-2">
              <p className="w-10 text-end font-medium text-xs">{current.toFixed(0)}%</p>
              <AnimatedCircularProgressBar
                className="size-3 text-[0px]"
                max={100}
                min={0}
                value={current}
                primaryColor="hsl(var(--chart-1))"
              />
            </section>
          </div>
          <ChartContainer config={chartConfig} className="aspect-auto h-[130px] w-full">
            <AreaChart accessibilityLayer data={chartData} margin={{ top: 12, left: 12, right: 12 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="ts" tickLine={false} axisLine={false} tickMargin={8} minTickGap={200} interval="preserveStartEnd" tickFormatter={(v) => formatRelativeTime(Number(v), Number(chartData[chartData.length - 1]?.ts))} />
              <YAxis tickLine={false} axisLine={false} mirror tickMargin={-15} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
              <Area isAnimationActive={false} dataKey="v" type="step" fill="hsl(var(--chart-1))" fillOpacity={0.3} stroke="hsl(var(--chart-1))" />
            </AreaChart>
          </ChartContainer>
        </section>
      </CardContent>
    </Card>
  )
}

/* ── Mem Chart (with swap overlay) ── */
function MemChart({ uuid, history, server }: { uuid: string; history: ServerDataWithTimestamp[]; server: ServerInfo }) {
  const { t } = useLocale()
  const chartData = useMemo(() => getServerHistory(history, uuid)
    .map(({ ts, server }) => ({ ts, mem: getMemPercent(server), swap: getSwapPercent(server) })), [history, uuid])

  const mem = getMemPercent(server)
  const swap = getSwapPercent(server)

  const chartConfig = { mem: { label: "Mem" }, swap: { label: "Swap" } } satisfies ChartConfig

  return (
    <Card>
      <CardContent className="px-6 py-3">
        <section className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <section className="flex items-center gap-4">
              <div className="flex flex-col">
                <p className="text-muted-foreground text-xs">{t("ServerDetail", "Mem")}</p>
                <div className="flex items-center gap-2">
                  <AnimatedCircularProgressBar
                    className="size-3 text-[0px]"
                    max={100}
                    min={0}
                    value={mem}
                    primaryColor="hsl(var(--chart-8))"
                  />
                  <p className="font-medium text-xs">{mem.toFixed(0)}%</p>
                </div>
              </div>
              <div className="flex flex-col">
                <p className="text-muted-foreground text-xs">{t("ServerDetail", "Swap")}</p>
                <div className="flex items-center gap-2">
                  <AnimatedCircularProgressBar
                    className="size-3 text-[0px]"
                    max={100}
                    min={0}
                    value={swap}
                    primaryColor="hsl(var(--chart-10))"
                  />
                  <p className="font-medium text-xs">{swap.toFixed(0)}%</p>
                </div>
              </div>
            </section>
            <section className="flex flex-col items-end gap-0.5">
              <div className="font-medium text-[11px]">
                {formatBytes(server.status.memUsed)} / {formatBytes(server.host.memTotal)}
              </div>
              <div className="font-medium text-[11px]">
                swap: {formatBytes(server.status.swapUsed)}
              </div>
            </section>
          </div>
          <ChartContainer config={chartConfig} className="aspect-auto h-[130px] w-full">
            <AreaChart accessibilityLayer data={chartData} margin={{ top: 12, left: 12, right: 12 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="ts" tickLine={false} axisLine={false} tickMargin={8} minTickGap={200} interval="preserveStartEnd" tickFormatter={(v) => formatRelativeTime(Number(v), Number(chartData[chartData.length - 1]?.ts))} />
              <YAxis tickLine={false} axisLine={false} mirror tickMargin={-15} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
              <Area isAnimationActive={false} dataKey="mem" type="step" fill="hsl(var(--chart-8))" fillOpacity={0.3} stroke="hsl(var(--chart-8))" />
              <Area isAnimationActive={false} dataKey="swap" type="step" fill="hsl(var(--chart-10))" fillOpacity={0.3} stroke="hsl(var(--chart-10))" />
            </AreaChart>
          </ChartContainer>
        </section>
      </CardContent>
    </Card>
  )
}

/* ── Disk Chart (with used/total) ── */
function DiskChart({ uuid, history, server }: { uuid: string; history: ServerDataWithTimestamp[]; server: ServerInfo }) {
  const { t } = useLocale()
  const chartData = useMemo(() => getServerHistory(history, uuid)
    .map(({ ts, server }) => ({ ts, v: getDiskPercent(server) })), [history, uuid])

  const disk = getDiskPercent(server)

  const chartConfig = { disk: { label: "Disk" } } satisfies ChartConfig

  return (
    <Card>
      <CardContent className="px-6 py-3">
        <section className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <p className="font-medium text-md">{t("ServerDetail", "Disk")}</p>
            <section className="flex flex-col items-end gap-0.5">
              <section className="flex items-center gap-2">
                <p className="w-10 text-end font-medium text-xs">{disk.toFixed(0)}%</p>
                <AnimatedCircularProgressBar
                  className="size-3 text-[0px]"
                  max={100}
                  min={0}
                  value={disk}
                  primaryColor="hsl(var(--chart-5))"
                />
              </section>
              <div className="font-medium text-[11px]">
                {formatBytes(server.status.diskUsed)} / {formatBytes(server.host.diskTotal)}
              </div>
            </section>
          </div>
          <ChartContainer config={chartConfig} className="aspect-auto h-[130px] w-full">
            <AreaChart accessibilityLayer data={chartData} margin={{ top: 12, left: 12, right: 12 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="ts" tickLine={false} axisLine={false} tickMargin={8} minTickGap={200} interval="preserveStartEnd" tickFormatter={(v) => formatRelativeTime(Number(v), Number(chartData[chartData.length - 1]?.ts))} />
              <YAxis tickLine={false} axisLine={false} mirror tickMargin={-15} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
              <Area isAnimationActive={false} dataKey="v" type="step" fill="hsl(var(--chart-5))" fillOpacity={0.3} stroke="hsl(var(--chart-5))" />
            </AreaChart>
          </ChartContainer>
        </section>
      </CardContent>
    </Card>
  )
}

/* ── Network Chart ── */
function NetworkScrubber({ select }: { select: (time?: number) => void }) {
  const area = usePlotArea()
  const nearestTime = useXAxisInverseDataSnapScale()
  if (!area || !nearestTime) return null
  const track = (event: PointerEvent<SVGRectElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const time = nearestTime(area.x + (event.clientX - rect.left) * area.width / rect.width)
    if (typeof time === "number") select(time)
  }
  return (
    <rect
      {...area} fill="transparent" className="cursor-crosshair"
      onPointerDown={track} onPointerMove={track}
      onPointerUp={(event) => { if (event.pointerType !== "mouse") select() }}
      onPointerCancel={() => select()} onPointerLeave={() => select()}
    />
  )
}

function NetworkRealtimeChart({ server, recent }: { server: ServerInfo; recent: NetworkSpeedSample[] }) {
  const { t } = useLocale()
  const { watchNetwork } = useServerData()
  const [metricHistory, setMetricHistory] = useState<NetworkSpeedSample[]>([])
  useEffect(() => {
    const controller = new AbortController()
    const unwatch = watchNetwork(server.uuid)
    let timer: ReturnType<typeof setTimeout> | undefined
    let loading = false
    let failures = 0
    setMetricHistory([])
    const load = async () => {
      if (loading || controller.signal.aborted || !isPageVisible()) return
      loading = true
      if (timer) clearTimeout(timer)
      try {
        const samples = await fetchNetworkMetricHistory(server.uuid, controller.signal)
        if (!controller.signal.aborted) setMetricHistory(samples)
        failures = 0
      } catch (error) {
        if (controller.signal.aborted) return
        if (isAuthorizationError(error)) { clearHistoryCaches(); setMetricHistory([]) }
        const delay = getRetryDelay(error, ++failures)
        if (!controller.signal.aborted && delay !== null && isPageVisible()) timer = setTimeout(load, delay)
      } finally { loading = false }
    }
    const resume = () => { if (isPageVisible()) void load() }
    document.addEventListener("visibilitychange", resume)
    window.addEventListener("focus", resume)
    void load()
    return () => {
      controller.abort()
      unwatch()
      if (timer) clearTimeout(timer)
      document.removeEventListener("visibilitychange", resume)
      window.removeEventListener("focus", resume)
    }
  }, [server.uuid, watchNetwork])
  const samples = useMemo(() => combineNetworkHistory(metricHistory, recent, Date.now()), [metricHistory, recent])
  const [hoveredAt, setHoveredAt] = useState<number>()
  const hovered = hoveredAt === undefined ? undefined : samples.find((sample) => sample.timestamp === hoveredAt)
  const { netOutSpeed, netInSpeed } = server.status
  const reading = hovered ?? { up: netOutSpeed, down: netInSpeed }
  const { top, ticks } = networkAxis(samples, netOutSpeed, netInSpeed)
  const first = samples[0]?.timestamp
  const last = samples[samples.length - 1]?.timestamp
  const chartConfig = {
    up: { label: t("ServerDetail", "Upload"), color: "hsl(var(--chart-1))" },
    down: { label: t("ServerDetail", "Download"), color: "hsl(var(--chart-4))" },
  } satisfies ChartConfig

  return (
    <Card className="km-network-chart @container min-w-0">
      <CardContent className="px-3 py-3 @[304px]:px-6">
        <section className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            {(["up", "down"] as const).map((key) => (
              <div key={key} className="flex min-w-0 basis-[94px] flex-col">
                <p className="text-muted-foreground text-xs">{chartConfig[key].label}</p>
                <div className="flex items-center gap-1">
                  <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: chartConfig[key].color }} />
                  <p className="whitespace-nowrap font-medium text-xs tabular-nums">
                    {formatSpeed(reading[key])}
                  </p>
                </div>
              </div>
            ))}
            <span className="ml-auto shrink-0 text-right text-[10px] text-muted-foreground tabular-nums">
              {hovered && formatDateTime(new Date(hovered.timestamp)).split(" ")[1]}
            </span>
          </div>
          <ChartContainer config={chartConfig} className="aspect-auto h-[130px] w-full" style={{ touchAction: "pan-y" }}>
            <LineChart accessibilityLayer data={samples} margin={{ top: 12, right: 10 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="timestamp" type="number" scale="time" domain={["dataMin", "dataMax"]}
                ticks={samples.length > 1 ? [first, last] : samples.length ? [last] : []}
                tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd"
                tickFormatter={(value) => formatRelativeTime(value, last)}
              />
              <YAxis
                tickLine={false} axisLine={false} tickMargin={6} width={68}
                tick={({ x, y, payload }) => (
                  <text className="km-speed-tick" x={x} y={y} textAnchor="end" dominantBaseline="central" fontSize={10} fill="hsl(var(--muted-foreground))">
                    {formatSpeedTick(payload.value)}
                  </text>
                )}
                type="number" ticks={ticks} interval={0} domain={[0, top]}
              />
              {(["up", "down"] as const).map((key) => (
                <Line
                  key={key} isAnimationActive={false} dataKey={key} type="linear" stroke={chartConfig[key].color}
                  pointerEvents="none" strokeWidth={1} dot={samples.length === 1 ? { r: 2 } : false} activeDot={false}
                />
              ))}
              {hovered && <ReferenceLine x={hovered.timestamp} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" pointerEvents="none" />}
              {hovered && (["up", "down"] as const).map((key) => hovered[key] !== null && (
                <ReferenceDot key={key} x={hovered.timestamp} y={hovered[key]} r={3} fill={chartConfig[key].color} stroke="none" pointerEvents="none" />
              ))}
              <NetworkScrubber select={setHoveredAt} />
            </LineChart>
          </ChartContainer>
        </section>
      </CardContent>
    </Card>
  )
}

/* ── Connect Chart (TCP/UDP) ── */
function ConnRealtimeChart({ uuid, history }: { uuid: string; history: ServerDataWithTimestamp[] }) {
  const chartData = useMemo(() => getServerHistory(history, uuid)
    .map(({ ts, server }) => ({ ts, tcp: server.status.tcpConn, udp: server.status.udpConn })), [history, uuid])

  const current = chartData.length > 0 ? chartData[chartData.length - 1] : { tcp: 0, udp: 0 }

  const chartConfig = { tcp: { label: "TCP" }, udp: { label: "UDP" } } satisfies ChartConfig

  return (
    <Card>
      <CardContent className="px-6 py-3">
        <section className="flex flex-col gap-1">
          <div className="flex items-center">
            <section className="flex items-center gap-4">
              <div className="flex w-12 flex-col">
                <p className="text-muted-foreground text-xs">TCP</p>
                <div className="flex items-center gap-1">
                  <span className="relative inline-flex size-1.5 rounded-full bg-[hsl(var(--chart-1))]" />
                  <p className="font-medium text-xs">{current.tcp}</p>
                </div>
              </div>
              <div className="flex w-12 flex-col">
                <p className="text-muted-foreground text-xs">UDP</p>
                <div className="flex items-center gap-1">
                  <span className="relative inline-flex size-1.5 rounded-full bg-[hsl(var(--chart-4))]" />
                  <p className="font-medium text-xs">{current.udp}</p>
                </div>
              </div>
            </section>
          </div>
          <ChartContainer config={chartConfig} className="aspect-auto h-[130px] w-full">
            <LineChart accessibilityLayer data={chartData} margin={{ top: 12, left: 12, right: 12 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="ts" tickLine={false} axisLine={false} tickMargin={8} minTickGap={200} interval="preserveStartEnd" tickFormatter={(v) => formatRelativeTime(Number(v), Number(chartData[chartData.length - 1]?.ts))} />
              <YAxis tickLine={false} axisLine={false} mirror tickMargin={-15} type="number" interval="preserveStartEnd" />
              <Line isAnimationActive={false} dataKey="tcp" type="linear" stroke="hsl(var(--chart-1))" strokeWidth={1} dot={false} />
              <Line isAnimationActive={false} dataKey="udp" type="linear" stroke="hsl(var(--chart-4))" strokeWidth={1} dot={false} />
            </LineChart>
          </ChartContainer>
        </section>
      </CardContent>
    </Card>
  )
}

/* ── Process Chart ── */
function ProcessChart({ uuid, history, server }: { uuid: string; history: ServerDataWithTimestamp[]; server: ServerInfo }) {
  const { t } = useLocale()
  const chartData = useMemo(() => getServerHistory(history, uuid)
    .map(({ ts, server }) => ({ ts, v: server.status.process })), [history, uuid])

  const chartConfig = { process: { label: "Process" } } satisfies ChartConfig

  return (
    <Card>
      <CardContent className="px-6 py-3">
        <section className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <p className="font-medium text-md">{t("ServerDetail", "Process")}</p>
            <section className="flex items-center gap-2">
              <p className="w-10 text-end font-medium text-xs">{server.status.process}</p>
            </section>
          </div>
          <ChartContainer config={chartConfig} className="aspect-auto h-[130px] w-full">
            <AreaChart accessibilityLayer data={chartData} margin={{ top: 12, left: 12, right: 12 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="ts" tickLine={false} axisLine={false} tickMargin={8} minTickGap={200} interval="preserveStartEnd" tickFormatter={(v) => formatRelativeTime(Number(v), Number(chartData[chartData.length - 1]?.ts))} />
              <YAxis tickLine={false} axisLine={false} mirror tickMargin={-15} />
              <Area isAnimationActive={false} dataKey="v" type="step" fill="hsl(var(--chart-2))" fillOpacity={0.3} stroke="hsl(var(--chart-2))" />
            </AreaChart>
          </ChartContainer>
        </section>
      </CardContent>
    </Card>
  )
}

/* ── Detail Tab Switch (matches original TabSwitch) ── */
function DetailTabSwitch({ currentTab, setCurrentTab, locale }: { currentTab: string; setCurrentTab: (tab: "Detail" | "Network") => void; locale: string }) {
  const { t } = useLocale()
  const tabs = ["Detail", "Network"] as const
  const disabledTabs: string[] = []
  const [indicator, setIndicator] = useState<{ x: number; w: number }>({ x: 0, w: 0 })
  const tabRefs = useRef<(HTMLDivElement | null)[]>([])

  useEffect(() => {
    const idx = tabs.indexOf(currentTab as typeof tabs[number])
    const el = tabRefs.current[idx]
    if (el) {
      setIndicator({
        x: idx !== 0 ? el.offsetLeft - 1 : el.offsetLeft,
        w: el.offsetWidth,
      })
    }
  }, [currentTab, locale])

  return (
    <div className="z-50 flex flex-col items-start rounded-[50px]">
      <div className="relative flex items-center gap-1 rounded-[50px] bg-stone-100 p-[3px] dark:bg-stone-800">
        {indicator.w > 0 && (
          <div
            className="absolute top-[3px] left-0 z-10 h-[35px] bg-white shadow-black/5 shadow-lg dark:bg-stone-700 dark:shadow-white/5"
            style={{
              borderRadius: 24,
              width: `${indicator.w}px`,
              transform: `translateX(${indicator.x}px)`,
              transition: "all 0.5s cubic-bezier(0.4, 0, 0.2, 1)",
            }}
          />
        )}
        {tabs.map((tab, index) => {
          const isDisabled = disabledTabs.includes(tab)
          return (
            <div
              key={tab}
              ref={(el) => { tabRefs.current[index] = el }}
              onClick={() => !isDisabled && setCurrentTab(tab as "Detail" | "Network")}
              className={cn(
                "relative rounded-3xl px-2.5 py-[8px] font-[600] text-[13px]",
                "transition-all duration-500 ease-in-out",
                {
                  "cursor-pointer text-stone-400 hover:text-stone-950 dark:text-stone-500 hover:dark:text-stone-50": !isDisabled,
                  "cursor-not-allowed text-stone-300 dark:text-stone-600": isDisabled,
                  "text-stone-950 dark:text-stone-50": currentTab === tab && !isDisabled,
                },
              )}
            >
              <div className="relative z-20 flex items-center gap-1">
                <p className="whitespace-nowrap">{t("ServerDetail", tab === "Detail" ? "tabDetail" : "tabNetwork")}</p>
                {isDisabled && <span className="ml-1 text-[10px] opacity-50">🚫</span>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ── Network Ping Error Boundary ── */
function NetworkPingError({ message }: { message: string }) {
  const { t } = useLocale()
  return (
    <div className="flex flex-col items-center justify-center p-8">
      <p className="mb-2 font-medium text-lg">{t("ServerDetail", "networkUnavailable")}</p>
      <p className="text-muted-foreground text-sm">{t("ServerDetail", "networkLoadError")}</p>
      <p className="mt-2 text-muted-foreground text-xs">{message}</p>
    </div>
  )
}

class NetworkPingErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; errorMsg: string }> {
  constructor(props: { children: ReactNode }) {
    super(props)
    this.state = { hasError: false, errorMsg: "" }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMsg: error?.message || String(error) }
  }
  render() {
    if (this.state.hasError) {
      return <NetworkPingError message={this.state.errorMsg} />
    }
    return this.props.children
  }
}

/* ── Network Ping Charts ── */
const emptyPingData: PingChartData = { tasks: [], points: [] }

function NetworkPingCharts({ uuid }: { uuid: string }) {
  const { t } = useLocale()
  const { data, failed } = usePingChart(uuid)
  const snapshot = data ?? emptyPingData
  const { tasks } = snapshot
  const { byTask, all } = useMemo(() => groupPingPoints(snapshot), [snapshot])
  const [selected, setSelected] = useState("All")
  const activeChart = byTask.has(selected) ? selected : "All"
  const [isPeakEnabled, setIsPeakEnabled] = useState(false)

  const taskIds = useMemo(() => tasks.map((task) => task.id), [tasks])
  const taskMap = useMemo(() => new Map(tasks.map((task) => [task.id, task])), [tasks])
  const getColor = useCallback((idx: number) => `hsl(var(--chart-${(idx % 10) + 1}))`, [])

  const chartConfig = useMemo(() => {
    const cfg: ChartConfig = {
      avg_delay: { label: t("ServerDetail", "avgDelay"), color: "hsl(var(--chart-1))" },
      packet_loss: { label: t("ServerDetail", "packetLoss"), color: "hsl(45, 100%, 60%)" },
    }
    taskIds.forEach((taskId, idx) => {
      const key = pingDataKey(taskId)
      cfg[key] = { label: taskMap.get(taskId)?.name || taskId, color: `hsl(var(--chart-${(idx % 10) + 1}))` }
    })
    return cfg
  }, [taskIds, taskMap, t])

  const rawDisplayData = byTask.get(activeChart) ?? all

  const displayData = useMemo(
    () => isPeakEnabled ? smoothPingChartData(rawDisplayData, activeChart, taskIds) : rawDisplayData,
    [isPeakEnabled, activeChart, rawDisplayData, taskIds],
  )

  if (!data && !failed) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader visible />
      </div>
    )
  }

  if (data && !data.points.length) {
    return (
      <div className="flex flex-col items-center justify-center p-8">
        <p className="mb-2 font-medium text-lg">{t("ServerDetail", "networkUnavailable")}</p>
        <p className="text-muted-foreground text-sm">{t("ServerDetail", "networkUnavailableDesc")}</p>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center p-8">
        <p className="font-medium text-sm opacity-40">{t("ServerDetail", "error")}</p>
      </div>
    )
  }

  return (
    <Card className="km-ping-chart min-w-0">
      <CardHeader className="flex flex-col items-stretch space-y-0 overflow-hidden rounded-t-lg p-0 sm:flex-row">
        <div className="flex flex-none flex-col justify-center gap-1 border-b px-6 py-4">
          <CardTitle className="flex flex-none items-center gap-0.5 text-md">
            {t("ServerDetail", "tabNetwork")}
          </CardTitle>
          <div className="flex items-center justify-between">
            <CardDescription className="mr-2 text-xs">
              {taskIds.length} {t("ServerDetail", "monitorCount")}
            </CardDescription>
            <div className="flex items-center space-x-2">
              <SwitchUI id="Peak" checked={isPeakEnabled} onCheckedChange={setIsPeakEnabled} />
              <Label className="text-xs" htmlFor="Peak">
                {t("ServerDetail", "peak_cut")}
              </Label>
            </div>
          </div>
        </div>
        <div className="flex w-full min-w-0 flex-wrap">
          {tasks.map((task) => {
            const taskId = task.id
            const summary = pingSummary(task, byTask.get(taskId) ?? [])
            return (
              <button
                type="button"
                key={taskId}
                data-active={activeChart === taskId}
                aria-pressed={activeChart === taskId}
                className="km-ping-metric-stat relative z-30 flex min-w-0 grow basis-40 cursor-pointer flex-col justify-center gap-1 border-neutral-200 border-b px-6 py-4 text-left data-[active=true]:bg-muted/50 sm:border-t-0 sm:border-l sm:px-6 dark:border-neutral-800"
                onClick={() => setSelected((prev) => prev === taskId ? "All" : taskId)}
              >
                <span className="max-w-full text-muted-foreground text-xs [overflow-wrap:anywhere]">{task.name}</span>
                <div className="flex flex-col gap-0.5">
                  <span className="font-bold text-md leading-none sm:text-lg">
                    {summary.latest}
                  </span>
                  <div className="flex flex-wrap items-center gap-x-2 text-[10px]">
                    <span className="text-green-500">↓{summary.min}</span>
                    <span className="text-red-500">↑{summary.max}</span>
                    <span className="text-muted-foreground">{summary.loss}</span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </CardHeader>
      <CardContent className="py-4 pr-2 pl-0 sm:pt-6 sm:pr-6 sm:pb-6 sm:pl-2">
        <ChartContainer config={chartConfig} className="aspect-auto h-[250px] w-full">
          <ComposedChart accessibilityLayer data={displayData} margin={{ left: 12, right: 12 }}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="created_at"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              tickLine={true}
              tickSize={3}
              axisLine={false}
              tickMargin={8}
              minTickGap={80}
              ticks={getPingChartTicks(displayData)}
              tickFormatter={(value) => {
                const date = new Date(value)
                return `${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`
              }}
            />
            <YAxis
              yAxisId="delay"
              tickLine={false}
              axisLine={false}
              tickMargin={15}
              minTickGap={20}
              tickFormatter={(value) => `${value}ms`}
            />
            {activeChart !== "All" && (
              <YAxis
                yAxisId="packet-loss"
                domain={[0, 100]}
                orientation="right"
                tickLine={false}
                axisLine={false}
                tickMargin={15}
                minTickGap={20}
                tickFormatter={(value) => `${value}%`}
              />
            )}
            <ChartTooltip
              isAnimationActive={false}
              content={
                <ChartTooltipContent
                  indicator="line"
                  labelKey="created_at"
                  labelFormatter={(_, payload) => {
                    if (!payload?.length) return ""
                    return formatDateTime(new Date(payload[0].payload.created_at))
                  }}
                  formatter={(value, name) => {
                    let formattedValue: string
                    let label: string
                    if (name === "packet_loss") {
                      formattedValue = `${Number(value).toFixed(2)}%`
                      label = t("ServerDetail", "packetLoss")
                    } else if (name === "avg_delay") {
                      formattedValue = `${Number(value).toFixed(2)}ms`
                      label = t("ServerDetail", "avgDelay")
                    } else {
                      formattedValue = `${Number(value).toFixed(2)}ms`
                      const taskId = String(name).replace(/^ping_/, "")
                      label = taskMap.get(taskId)?.name || String(name)
                    }
                    return (
                      <div className="flex flex-1 items-center justify-between leading-none">
                        <span className="text-muted-foreground">{label}</span>
                        <span className="ml-2 font-medium text-foreground tabular-nums">{formattedValue}</span>
                      </div>
                    )
                  }}
                />
              }
            />
            {activeChart === "All" && (
              <ChartLegend
                content={(props: any) => (
                  <ChartLegendContent payload={props.payload} verticalAlign={props.verticalAlign} />
                )}
              />
            )}
            {activeChart !== "All" && (
              <Area
                isAnimationActive={false}
                dataKey="packet_loss"
                stroke="none"
                fill="hsl(45, 100%, 60%)"
                fillOpacity={0.3}
                yAxisId="packet-loss"
              />
            )}
            {activeChart !== "All" && (
              <Line
                isAnimationActive={false}
                strokeWidth={1}
                type="linear"
                dot={false}
                dataKey="avg_delay"
                stroke={getColor(taskIds.indexOf(activeChart))}
                yAxisId="delay"
              />
            )}
            {activeChart === "All" &&
              taskIds.map((taskId, idx) => (
                <Line
                  key={taskId}
                  isAnimationActive={false}
                  strokeWidth={1}
                  type="linear"
                  dot={false}
                  dataKey={pingDataKey(taskId)}
                  stroke={getColor(idx)}
                  // Only skip timestamps from other probes. Explicit nulls break the curve.
                  shape={(props: LineDrawShapeProps) => (
                    <LineDrawShape {...props} points={props.points?.filter((_, i) => displayData[i]?.[pingDataKey(taskId)] !== undefined)} />
                  )}
                  yAxisId="delay"
                />
              ))}
          </ComposedChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

/* ── Server Detail Summary (progress bars below header) ── */
function ServerDetailSummary({ server }: { server: ServerInfo }) {
  const { t } = useLocale()
  const cpu = server.status.cpu
  const mem = getMemPercent(server)
  const disk = getDiskPercent(server)

  return (
    <div className="mb-2 flex flex-wrap items-center gap-4">
      <section className="flex w-24 flex-col justify-center gap-1 px-1.5 py-1">
        <section className="flex items-center justify-between">
          <span className="text-[10px] text-muted-foreground">CPU</span>
          <span className="font-medium text-[10px]">{cpu.toFixed(2)}%</span>
        </section>
        <SummaryUsageBar value={cpu} />
      </section>
      <section className="flex w-24 flex-col justify-center gap-1 px-1.5 py-1">
        <section className="flex items-center justify-between">
          <span className="text-[10px] text-muted-foreground">{t("ServerDetail", "Mem")}</span>
          <span className="font-medium text-[10px]">{mem.toFixed(2)}%</span>
        </section>
        <SummaryUsageBar value={mem} />
      </section>
      <section className="flex w-24 flex-col justify-center gap-1 px-1.5 py-1">
        <section className="flex items-center justify-between">
          <span className="text-[10px] text-muted-foreground">{t("ServerDetail", "Disk")}</span>
          <span className="font-medium text-[10px]">{disk.toFixed(2)}%</span>
        </section>
        <SummaryUsageBar value={disk} />
      </section>
      <section className="flex min-w-[85px] flex-col justify-center px-1.5 py-1">
        <section className="flex items-center justify-between gap-4">
          <span className="text-[10px] text-muted-foreground">{t("ServerDetail", "Process")}</span>
          <span className="font-medium text-[10px]">{server.status.process}</span>
        </section>
      </section>
      <section className="flex min-w-[70px] flex-col justify-center gap-0.5 px-1.5 py-1">
        <section className="flex items-center justify-between gap-4">
          <span className="text-[10px] text-muted-foreground">TCP</span>
          <span className="font-medium text-[10px]">{server.status.tcpConn}</span>
        </section>
        <section className="flex items-center justify-between gap-4">
          <span className="text-[10px] text-muted-foreground">UDP</span>
          <span className="font-medium text-[10px]">{server.status.udpConn}</span>
        </section>
      </section>
      <section className="flex min-w-[120px] flex-col justify-center gap-0.5 px-1.5 py-1">
        <section className="flex items-center justify-between gap-4">
          <span className="text-[10px] text-muted-foreground">{t("ServerDetail", "Upload")}</span>
          <span className="whitespace-nowrap font-medium text-[10px] tabular-nums">{formatSpeed(server.status.netOutSpeed)}</span>
        </section>
        <section className="flex items-center justify-between gap-4">
          <span className="text-[10px] text-muted-foreground">{t("ServerDetail", "Download")}</span>
          <span className="whitespace-nowrap font-medium text-[10px] tabular-nums">{formatSpeed(server.status.netInSpeed)}</span>
        </section>
      </section>
    </div>
  )
}

function SummaryUsageBar({ value }: { value: number }) {
  return (
    <Progress
      aria-label="Server Usage Bar"
      aria-labelledby="Server Usage Bar"
      value={value}
      indicatorClassName={value > 90 ? "bg-red-500" : value > 70 ? "bg-orange-400" : "bg-green-500"}
      className="h-[3px] rounded-sm bg-stone-200 dark:bg-stone-800"
    />
  )
}
