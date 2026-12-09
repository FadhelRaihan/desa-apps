import { cn } from "cn";
import { Separator } from "@/components/ui/separator";

interface DesaAppsLogoProps {
  className?: string;
  showWordmark?: boolean;
  size?: number;
  responsive?: boolean;
}

export function DesaAppsLogo({
  className,
  showWordmark = true,
  size = 34,
  responsive = false,
}: DesaAppsLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 80 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Logo Desa Apps"
        className={responsive ? "h-7 w-7 sm:h-8 sm:w-8" : undefined}
      >
        <rect x="0" y="0" width="80" height="80" rx="18" fill="#1D4ED8" />
        <polygon points="8,50 40,18 72,50" fill="#FFFFFF" />
        <rect x="8" y="50" width="64" height="24" fill="#FFFFFF" />
        <rect x="32" y="58" width="16" height="16" rx="7" fill="#1D4ED8" />
        <rect x="12" y="55" width="11" height="8" rx="2" fill="#1D4ED8" />
        <rect x="57" y="55" width="11" height="8" rx="2" fill="#1D4ED8" />
      </svg>

      {showWordmark && (
        <>
          <Separator
            orientation="vertical"
            className={
              responsive
                ? "data-[orientation=vertical]:h-5 sm:data-[orientation=vertical]:h-6"
                : "data-[orientation=vertical]:h-6"
            }
          />
          <div className="flex flex-col leading-none">
            <span
              className={cn(
                "font-extrabold tracking-tight text-primary",
                responsive ? "text-sm sm:text-base" : "text-base"
              )}
            >
              Desa
            </span>
            <span
              className={cn(
                "font-semibold tracking-[0.25em] text-muted-foreground",
                responsive ? "text-[8px] sm:text-[9px]" : "text-[9px]"
              )}
            >
              APPS
            </span>
          </div>
        </>
      )}
    </div>
  );
}
