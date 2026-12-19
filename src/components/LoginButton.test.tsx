import { afterEach, describe, expect, it, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { LoginButton } from "@/components/LoginButton"

describe("LoginButton", () => {
  afterEach(() => vi.unstubAllEnvs())
  it("opens the system admin page under the configured deployment prefix", () => {
    vi.stubEnv("BASE_URL", "/monitor/test/")
    expect(renderToStaticMarkup(<LoginButton />)).toContain('href="/monitor/test/admin"')
  })

  it("links to Komari's official admin entry with full-page navigation", () => {
    const html = renderToStaticMarkup(<LoginButton />)

    expect(html).toContain('href="/admin"')
    expect(html).not.toContain("<button")
  })
})
