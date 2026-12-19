import { useNavigate } from "react-router"
import { useCallback, useEffect, useState } from "react"
import ThemeSwitcher from "@/components/ThemeSwitcher"
import LanguageSwitcher from "@/components/LanguageSwitcher"
import { SearchButton } from "@/components/SearchButton"
import { LoginButton } from "@/components/LoginButton"
import { usePublicInfo } from "@/hooks/usePublicInfo"
import { useLocale } from "@/context/locale-context"
import { AnimateCountClient } from "@/components/AnimateCount"
import { resolveSiteDescription } from "@/lib/site-description"

function Clock() {
  const [time, setTime] = useState({ hh: new Date().getHours(), mm: new Date().getMinutes(), ss: new Date().getSeconds() })

  useEffect(() => {
    const id = setInterval(() => {
      const now = new Date()
      setTime({ hh: now.getHours(), mm: now.getMinutes(), ss: now.getSeconds() })
    }, 1000)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="flex items-center font-medium text-sm">
      <AnimateCountClient count={time.hh} minDigits={2} />
      <span className="mb-px font-medium text-sm opacity-50">:</span>
      <AnimateCountClient count={time.mm} minDigits={2} />
      <span className="mb-px font-medium text-sm opacity-50">:</span>
      <AnimateCountClient count={time.ss} minDigits={2} />
    </div>
  )
}

export default function Header() {
  const navigate = useNavigate()
  const { t } = useLocale()
  const { info } = usePublicInfo()
  const siteName = info?.sitename || "KomariDash"
  const siteDesc = resolveSiteDescription(info?.description, t("Header", "desc"))

  const handleLogoClick = useCallback(() => {
    sessionStorage.removeItem("selectedTag")
    navigate("/")
  }, [navigate])

  return (
    <div className="km-navbar mx-auto w-full max-w-5xl">
      <section className="flex items-center justify-between">
        <button
          type="button"
          onClick={handleLogoClick}
          className="flex cursor-pointer items-center font-medium text-base transition-opacity duration-300 hover:opacity-50"
        >
          <img src={`${import.meta.env.BASE_URL}favicon.ico`} alt="" className="mr-1 size-6 object-contain" onError={(event) => { event.currentTarget.style.display = "none" }} />
          {siteName}
          <span className="mx-2 hidden h-4 w-px bg-border md:block" />
          <p className="hidden font-medium text-sm opacity-40 md:block">{siteDesc}</p>
        </button>
        <section className="flex items-center gap-2">
          <SearchButton />
          <LanguageSwitcher />
          <ThemeSwitcher />
          <LoginButton />
        </section>
      </section>
      <section className="mt-10 flex flex-col md:mt-16">
        <p className="font-semibold text-base">{t("Overview", "title")}</p>
        <div className="flex items-center gap-1">
          <p className="font-medium text-sm opacity-50">{t("Overview", "time")}</p>
          <Clock />
        </div>
      </section>
    </div>
  )
}
