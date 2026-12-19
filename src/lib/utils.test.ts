import { describe, expect, it } from "vitest"
import { formatBytes, getThemeSetting } from "@/lib/utils"
import { GetFontLogoClass, IsWindows } from "@/lib/logo-class"

it("uses real booleans for managed switches and falls back on malformed input", () => {
  expect(getThemeSetting({ test: "false" }, "test", false)).toBe(false)
  expect(getThemeSetting({ test: false }, "test", true)).toBe(false)
  expect(getThemeSetting({ test: null }, "test", true)).toBe(true)
})

it("matches OS names without mistaking an architecture or Darwin for a distro", () => {
  expect(GetFontLogoClass("Linux aarch64")).toBe("tux")
  expect(GetFontLogoClass("Arch Linux")).toBe("archlinux")
  expect(GetFontLogoClass("Darwin")).toBe("apple")
  expect(IsWindows("Darwin")).toBe(false)
  expect(IsWindows("Win11")).toBe(true)
})

describe("formatBytes", () => {
  it("uses the original binary byte units for traffic and memory", () => {
    expect(formatBytes(0)).toBe("0 Bytes")
    expect(formatBytes(0.5)).toBe("0.5 Bytes")
    expect(formatBytes(487)).toBe("487 Bytes")
    expect(formatBytes(1024)).toBe("1 KiB")
    expect(formatBytes(1024 ** 2)).toBe("1 MiB")
    expect(formatBytes(1024 ** 4)).toBe("1 TiB")
    expect(formatBytes(1024 ** 8)).toBe("1 YiB")
    expect(`${formatBytes(712.74 * 1024)}/s`).toBe("712.74 KiB/s")
    expect(`${formatBytes(2.45 * 1024 ** 2)}/s`).toBe("2.45 MiB/s")
  })
})
