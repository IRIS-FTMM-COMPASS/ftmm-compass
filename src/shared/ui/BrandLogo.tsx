import { cn } from "@/shared/utils"
import logoFtmm from "@/assets/branding/logo-ftmm.webp"
import logoUnair from "@/assets/branding/logo-unair.webp"
import logoUnairEmblemWhite from "@/assets/branding/logo-unair-emblem-white.webp"
import logoFtmmWordmarkWhite from "@/assets/branding/logo-ftmm-wordmark-white.webp"
import ftmmCompassLogo from "@/assets/branding/logo-ftmm-compass.webp"
import logoIrisWhite from "@/assets/branding/logo-iris-white.webp"

interface BrandLogoProps {
  variant?: "sidebar" | "login-hero" | "login-form" | "header"
  className?: string
  showSubtitle?: boolean
}

export default function BrandLogo({
  variant = "sidebar",
  className,
  showSubtitle = true,
}: BrandLogoProps) {
  if (variant === "sidebar") {
    return (
      <div className={cn("flex flex-col", className)}>
        <div className="flex items-center gap-3 px-1 pt-1">
          <div
            aria-hidden="true"
            className="h-7 aspect-[184/256] brand-gradient flex-shrink-0 transition-transform duration-700 group-hover:rotate-180"
            style={{
              WebkitMaskImage: `url(${ftmmCompassLogo})`,
              maskImage: `url(${ftmmCompassLogo})`,
              WebkitMaskSize: "contain",
              maskSize: "contain",
              WebkitMaskRepeat: "no-repeat",
              maskRepeat: "no-repeat",
              WebkitMaskPosition: "center",
              maskPosition: "center",
            }}
          />
          <div className="min-w-0">
            <div className="brand-gradient bg-clip-text font-heading text-sm font-bold tracking-wide whitespace-nowrap text-transparent min-[360px]:text-base sm:text-lg">
              FTMM COMPASS
            </div>
            {showSubtitle && (
              <p className="text-[9px] text-muted uppercase tracking-wider font-mono whitespace-nowrap min-[360px]:text-[10px]">
                Academic Advisor
              </p>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (variant === "login-hero") {
    return (
      <div className={cn("flex items-center gap-4", className)}>
        <img
          src={logoUnairEmblemWhite}
          alt="Logo Universitas Airlangga"
          className="h-10 w-auto object-contain"
        />
        <img
          src={logoFtmmWordmarkWhite}
          alt="Logo FTMM UNAIR"
          className="h-10 w-auto object-contain"
        />
        <img
          src={logoIrisWhite}
          alt="Logo IRIS"
          className="h-10 w-auto object-contain"
        />
      </div>
    )
  }

  if (variant === "login-form") {
    return (
      <div
        className={cn("flex items-center justify-center gap-3 mb-6", className)}
      >
        <div className="bg-white p-3 rounded-2xl border border-border flex items-center gap-3">
          <img
            src={logoUnair}
            alt="Logo Universitas Airlangga"
            className="w-12 h-12 object-contain"
          />
          <div className="h-8 w-px bg-border" />
          <img
            src={logoFtmm}
            alt="Logo FTMM UNAIR"
            className="h-9 max-w-[180px] object-contain"
          />
        </div>
      </div>
    )
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <img
        src={logoUnair}
        alt="UNAIR"
        className="w-7 h-7 object-contain flex-shrink-0"
      />
      <img
        src={logoFtmm}
        alt="FTMM"
        className="h-6 max-w-[100px] object-contain flex-shrink-0"
      />
    </div>
  )
}
