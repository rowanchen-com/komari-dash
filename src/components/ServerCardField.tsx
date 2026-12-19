import type { CSSProperties, ReactNode } from "react"
import { Link } from "react-router"
import { cn } from "@/lib/utils"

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
