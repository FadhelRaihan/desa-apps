"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  FileText,
  MessageSquareWarning,
  Newspaper,
  UserCircle,
} from "lucide-react";
import { cn } from "cn";

const NAV_ITEMS = [
  { href: "/beranda", label: "Beranda", icon: Home },
  { href: "/surat", label: "Surat", icon: FileText },
  { href: "/pengaduan", label: "Pengaduan", icon: MessageSquareWarning },
  { href: "/berita", label: "Berita", icon: Newspaper },
  { href: "/profil", label: "Profil", icon: UserCircle },
] as const;

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background"
    >
      <div className="mx-auto grid h-16 max-w-md grid-cols-5 gap-1 px-2 py-1.5">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-semibold transition-colors",
                isActive
                  ? "bg-secondary font-bold text-secondary-foreground"
                  : "text-muted-foreground hover:bg-muted"
              )}
            >
              <Icon
                className={cn(
                  "size-5",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}
                strokeWidth={isActive ? 2.1 : 1.8}
              />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
