import { memo } from "react"
import ServerFlag from "@/components/ServerFlag"
import ServerUsageBar from "@/components/ServerUsageBar"
import { ServerCardField, ServerCardLink, ServerSpeedFields } from "@/components/ServerCardField"
import { formatTraffic, trafficDetails } from "@/lib/traffic"
import { Card } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import type { ServerInfo } from "@/types/komari"
import { cn, getMemPercent, getDiskPercent, getThemeSetting } from "@/lib/utils"
import { GetFontLogoClass, GetOsName, IsWindows, MageMicrosoftWindows } from "@/lib/logo-class"
import { useLocale } from "@/context/locale-context"
import { usePublicInfo } from "@/hooks/usePublicInfo"

export default memo(function ServerCardInline({ server }: { server: ServerInfo }) {
  const { info } = usePublicInfo()
  const { t } = useLocale()
  const settings = info?.theme_settings
  const showFlag = getThemeSetting(settings, "showFlag", true)

  const cpu = server.status.cpu
  const mem = getMemPercent(server)
  const stg = getDiskPercent(server)

  if (!server.online) {
    return (
      <ServerCardLink uuid={server.uuid}>
        <Card className="flex min-h-[61px] min-w-[968px] flex-row items-center justify-start gap-3 p-3 transition-all hover:shadow-sm hover:ring-stone-300 md:px-5 lg:flex-row dark:hover:ring-stone-700">
          <ServerCardField as="section" uuid={server.uuid} name="identity" className={cn("grid items-center gap-2 lg:w-40")} style={{ gridTemplateColumns: "auto auto 1fr" }}>
            <span className="h-2 w-2 shrink-0 self-center rounded-full bg-red-500" />
            <div className={cn("flex items-center justify-center", showFlag ? "min-w-[17px]" : "min-w-0")}>
              {showFlag && <ServerFlag region={server.region} />}
            </div>
            <div className="relative w-28">
              <p className={cn("break-normal font-bold tracking-tight", showFlag ? "text-xs" : "text-sm")}>{server.name}</p>
            </div>
          </ServerCardField>
        </Card>
      </ServerCardLink>
    )
  }

  const trafficTitle = trafficDetails(server, t).title
  return (
    <ServerCardLink uuid={server.uuid}>
      <Card className="flex min-h-[61px] w-full min-w-[968px] cursor-pointer items-center justify-start gap-3 p-3 transition-all hover:shadow-sm hover:ring-stone-300 md:px-5 lg:flex-row dark:hover:ring-stone-700">
        <ServerCardField as="section" uuid={server.uuid} name="identity" className={cn("grid items-center gap-2 lg:w-36")} style={{ gridTemplateColumns: "auto auto 1fr" }}>
          <span className="h-2 w-2 shrink-0 self-center rounded-full bg-green-500" />
          <div className={cn("flex items-center justify-center", showFlag ? "min-w-[17px]" : "min-w-0")}>
            {showFlag && <ServerFlag region={server.region} />}
          </div>
          <div className="relative w-28">
            <p className={cn("break-normal font-bold tracking-tight", showFlag ? "text-xs" : "text-sm")}>{server.name}</p>
          </div>
        </ServerCardField>
        <Separator orientation="vertical" className="server-card-field mx-0 ml-2 h-8" style={{ viewTransitionName: `server-${server.uuid}-separator` }} />
        <div className="flex flex-1 flex-col gap-2">
          <section className="grid flex-1 grid-cols-[76px_80px_repeat(3,minmax(50px,1fr))_repeat(2,80px)_repeat(2,84px)] items-center gap-3">
            <ServerCardField uuid={server.uuid} name="system" className="flex flex-row items-center gap-2 whitespace-nowrap">
              <div className="font-semibold text-xs">
                {IsWindows(server.host.os) ? (
                  <MageMicrosoftWindows className="size-2.5" />
                ) : (
                  <p className={`fl-${GetFontLogoClass(server.host.os)}`} />
                )}
              </div>
              <div className="flex w-14 flex-col">
                <p className="text-muted-foreground text-xs">{t("ServerCard", "System")}</p>
                <div className="flex items-center font-semibold text-[10.5px]">
                  {IsWindows(server.host.os) ? "Windows" : GetOsName(server.host.os)}
                </div>
              </div>
            </ServerCardField>
            <ServerCardField uuid={server.uuid} name="uptime" className="flex w-20 flex-col">
              <p className="text-muted-foreground text-xs">{t("ServerCard", "Uptime")}</p>
              <div className="flex items-center font-semibold text-xs">
                {Math.floor(server.status.uptime / 86400)} {t("ServerDetail", "Days")}
              </div>
            </ServerCardField>
            <ServerCardField uuid={server.uuid} name="cpu" className="flex min-w-0 flex-col">
              <p className="text-muted-foreground text-xs">{t("ServerCard", "CPU")}</p>
              <div className="flex items-center font-semibold text-xs">{cpu.toFixed(2)}%</div>
              <ServerUsageBar value={cpu} />
            </ServerCardField>
            <ServerCardField uuid={server.uuid} name="memory" className="flex min-w-0 flex-col">
              <p className="text-muted-foreground text-xs">{t("ServerCard", "Mem")}</p>
              <div className="flex items-center font-semibold text-xs">{mem.toFixed(2)}%</div>
              <ServerUsageBar value={mem} />
            </ServerCardField>
            <ServerCardField uuid={server.uuid} name="disk" className="flex min-w-0 flex-col">
              <p className="text-muted-foreground text-xs">{t("ServerCard", "STG")}</p>
              <div className="flex items-center font-semibold text-xs">{stg.toFixed(2)}%</div>
              <ServerUsageBar value={stg} />
            </ServerCardField>
            <ServerSpeedFields server={server} />
            <ServerCardField uuid={server.uuid} name="total-upload" className="flex w-20 flex-col">
              <p className="text-muted-foreground text-xs">{t("ServerCard", "TotalUpload")}</p>
              <div title={trafficTitle} className="flex items-center font-semibold text-xs">{formatTraffic(server.status.netOutTransfer)}</div>
            </ServerCardField>
            <ServerCardField uuid={server.uuid} name="total-download" className="flex w-20 flex-col">
              <p className="text-muted-foreground text-xs">{t("ServerCard", "TotalDownload")}</p>
              <div title={trafficTitle} className="flex items-center font-semibold text-xs">{formatTraffic(server.status.netInTransfer)}</div>
            </ServerCardField>
          </section>
        </div>
      </Card>
    </ServerCardLink>
  )
})
