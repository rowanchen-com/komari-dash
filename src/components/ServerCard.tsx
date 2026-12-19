import { memo } from "react"
import ServerFlag from "@/components/ServerFlag"
import ServerUsageBar from "@/components/ServerUsageBar"
import { ServerCardField, ServerCardLink, ServerSpeedFields } from "@/components/ServerCardField"
import { formatTraffic, trafficDetails } from "@/lib/traffic"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import type { ServerInfo } from "@/types/komari"
import { cn, getMemPercent, getDiskPercent, getThemeSetting } from "@/lib/utils"
import { GetFontLogoClass, GetOsName, IsWindows, MageMicrosoftWindows } from "@/lib/logo-class"
import { useLocale } from "@/context/locale-context"
import { usePublicInfo } from "@/hooks/usePublicInfo"

export default memo(function ServerCard({ server }: { server: ServerInfo }) {
  const { info } = usePublicInfo()
  const { t } = useLocale()
  const settings = info?.theme_settings
  const showFlag = getThemeSetting(settings, "showFlag", true)
  const showNetTransfer = getThemeSetting(settings, "showNetTransfer", false)
  const fixedTopServerName = getThemeSetting(settings, "fixedTopServerName", false)

  const cpu = server.status.cpu
  const mem = getMemPercent(server)
  const stg = getDiskPercent(server)

  if (!server.online) {
    return (
      <ServerCardLink uuid={server.uuid}>
        <Card
          className={cn(
            "flex cursor-pointer flex-col items-center justify-start gap-3 p-3 transition-all hover:shadow-sm hover:ring-stone-300 md:px-5 dark:hover:ring-stone-700",
            showNetTransfer ? "min-h-[123px] lg:min-h-[91px]" : "min-h-[93px] lg:min-h-[61px]",
            {
              "flex-col": fixedTopServerName,
              "min-[1100px]:flex-row": !fixedTopServerName,
            },
          )}
        >
          <ServerCardField as="section" uuid={server.uuid} name="identity"
            className={cn("grid min-w-0 max-w-full items-center gap-2 [overflow-wrap:anywhere]", {
              "min-[1100px]:w-40": !fixedTopServerName,
            })}
            style={{ gridTemplateColumns: "auto auto 1fr" }}
          >
            <span className="h-2 w-2 shrink-0 self-center rounded-full bg-red-500" />
            <div className={cn("flex items-center justify-center", showFlag ? "min-w-[17px]" : "min-w-0")}>
              {showFlag && <ServerFlag region={server.region} />}
            </div>
            <div className="relative">
              <p className={cn("break-normal font-bold tracking-tight", showFlag ? "text-xs" : "text-sm")}>
                {server.name}
              </p>
            </div>
          </ServerCardField>
        </Card>
      </ServerCardLink>
    )
  }

  const trafficTitle = showNetTransfer ? trafficDetails(server, t).title : undefined
  return (
    <ServerCardLink uuid={server.uuid}>
      <Card
        className={cn(
          "flex cursor-pointer flex-col items-center justify-start gap-3 p-3 transition-all hover:shadow-sm hover:ring-stone-300 md:px-5 dark:hover:ring-stone-700",
          showNetTransfer ? "min-h-[123px] lg:min-h-[91px]" : "min-h-[93px] lg:min-h-[61px]",
          {
            "flex-col": fixedTopServerName,
            "min-[1100px]:flex-row min-[1100px]:pr-2!": !fixedTopServerName,
          },
        )}
      >
        <ServerCardField as="section" uuid={server.uuid} name="identity"
          className={cn("grid min-w-0 max-w-full items-center gap-2 [overflow-wrap:anywhere]", {
            "min-[1100px]:w-40": !fixedTopServerName,
          })}
          style={{ gridTemplateColumns: "auto auto 1fr" }}
        >
          <span className="h-2 w-2 shrink-0 self-center rounded-full bg-green-500" />
          <div className={cn("flex items-center justify-center", showFlag ? "min-w-[17px]" : "min-w-0")}>
            {showFlag && <ServerFlag region={server.region} />}
          </div>
          <div className="relative">
            <p className={cn("break-normal font-bold tracking-tight", showFlag ? "text-xs" : "text-sm")}>
              {server.name}
            </p>
          </div>
        </ServerCardField>
        <div className={cn("@container flex w-[330px] max-w-full shrink-0 flex-col gap-2", fixedTopServerName ? "lg:w-full" : "min-[1100px]:ml-auto min-[1100px]:w-[317px]")}>
          <section className="server-metrics grid items-center">
            {fixedTopServerName && (
              <ServerCardField uuid={server.uuid} name="system" className="col-span-1 hidden items-center gap-2 lg:flex lg:flex-row">
                <div className="font-semibold text-xs">
                  {IsWindows(server.host.os) ? (
                    <MageMicrosoftWindows className="size-[10px]" />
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
            )}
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
            <div className="server-speeds">
              <ServerSpeedFields server={server} />
            </div>
          </section>
          {showNetTransfer && (
            <section title={trafficTitle} className="flex flex-wrap items-center justify-between gap-1">
              <Badge variant="secondary" className="server-card-field flex-1 items-center justify-center text-nowrap rounded-[8px] border-muted-50 text-[11px] shadow-md shadow-neutral-200/30 dark:shadow-none"
                style={{ viewTransitionName: `server-${server.uuid}-transfer-upload` }}>
                {t("ServerCard", "Upload")}:{formatTraffic(server.status.netOutTransfer)}
              </Badge>
              <Badge variant="outline" className="server-card-field flex-1 items-center justify-center text-nowrap rounded-[8px] text-[11px] shadow-md shadow-neutral-200/30 dark:shadow-none"
                style={{ viewTransitionName: `server-${server.uuid}-transfer-download` }}>
                {t("ServerCard", "Download")}:{formatTraffic(server.status.netInTransfer)}
              </Badge>
            </section>
          )}
        </div>
      </Card>
    </ServerCardLink>
  )
})
