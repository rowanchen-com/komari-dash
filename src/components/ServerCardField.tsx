import type { CSSProperties, ReactNode } from "react"
import { Link } from "react-router"
import { cn } from "@/lib/utils"
import { formatSpeed } from "@/lib/traffic"
import { useLocale } from "@/context/locale-context"
import type { ServerInfo } from "@/types/komari"

type Field = "identity" | "cpu" | "memory" | "disk" | "upload" | "download" | "system" | "uptime" | "total-upload" | "total-download" | "transfer-upload" | "transfer-download"

export function ServerCardLink({ uuid, children }: { uuid: string; children: ReactNode }) {
  return (
    <Link
      className="server-card-link km-node-card"
      to={`/server/${uuid}`}
      state={{ fromOverview: true }}
      style={{ viewTransitionName: `server-${uuid}` }}
    >
      {children}
    </Link>
  )
}

export function ServerSpeedFields({ server }: { server: ServerInfo }) {
  const { t } = useLocale()
  return (
    <>
      {(["upload", "download"] as const).map((name) => {
        const upload = name === "upload"
        const speed = formatSpeed(upload ? server.status.netOutSpeed : server.status.netInSpeed)
        return (
          <ServerCardField key={name} uuid={server.uuid} name={name} className="flex min-w-0 flex-col">
            <p className="text-muted-foreground text-xs">{t("ServerCard", upload ? "Upload" : "Download")}</p>
            <div className="whitespace-nowrap font-semibold text-[11px] leading-tight tabular-nums" data-long-rate={speed.length > 10 || undefined}>{speed}</div>
          </ServerCardField>
        )
      })}
    </>
  )
}

export function ServerCardField({ uuid, name, as: Element = "div", className, style, children }: {
  uuid: string
  name: Field
  as?: "div" | "section"
  className?: string
  style?: CSSProperties
  children: ReactNode
}) {
  return (
    <Element
      className={cn("server-card-field", className)}
      data-server-field={name}
      style={{ ...style, viewTransitionName: `server-${uuid}-${name}` }}
    >
      {children}
    </Element>
  )
}
