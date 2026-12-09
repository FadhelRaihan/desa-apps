"use client";

import { useState } from "react";
import Link from "next/link";
import type { Role } from "@prisma/client";
import { ChevronRight, Inbox, MessageSquareWarning } from "lucide-react";
import { formatPengaduanStatus } from "@/lib/format-pengaduan";
import { formatDateId } from "@/lib/format-warga";
import type { PengaduanItemDto } from "@/services/pengaduan.service";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface PengaduanListClientProps {
  myReports: PengaduanItemDto[];
  inbox: PengaduanItemDto[];
  openInboxCount: number;
  actorRole: Role;
  initialTab?: string;
}

function PengaduanCompactCard({
  item,
  mode,
}: {
  item: PengaduanItemDto;
  mode: "mine" | "inbox";
}) {
  const statusInfo = formatPengaduanStatus(item.status);
  const targetLabel =
    item.target === "RW"
      ? "Ke RW"
      : item.rt
        ? `Ke RT ${String(item.rt.nomor_rt).padStart(2, "0")}`
        : "Ke RT";

  const subtitle =
    mode === "inbox"
      ? `${item.is_identity_hidden ? "Anonim" : item.pelapor?.nama_lengkap ?? "Warga"} · ${targetLabel}`
      : `${targetLabel}${item.is_anonymous ? " · Anonim" : ""}`;

  return (
    <Link href={`/pengaduan/${item.id}`} className="block">
      <Card className="py-3 transition-[background-color,transform] duration-150 hover:bg-muted active:scale-[0.99]">
        <CardHeader className="gap-1.5 px-3.5">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="truncate">{item.judul}</CardTitle>
            <div className="flex shrink-0 items-center gap-1.5">
              <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
              <ChevronRight className="size-4 text-muted-foreground" />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <CardDescription className="truncate text-xs">
              {subtitle}
            </CardDescription>
            <span className="shrink-0 text-xs text-muted-foreground">
              {formatDateId(item.created_at)}
            </span>
          </div>
        </CardHeader>
      </Card>
    </Link>
  );
}

export function PengaduanListClient({
  myReports,
  inbox,
  openInboxCount,
  actorRole,
  initialTab,
}: PengaduanListClientProps) {
  const hasInbox = actorRole === "RT" || actorRole === "RW";
  const defaultTab = hasInbox && initialTab === "masuk" ? "masuk" : "mine";
  const [activeTab, setActiveTab] = useState(defaultTab);

  if (!hasInbox) {
    return myReports.length === 0 ? (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MessageSquareWarning />
          </EmptyMedia>
          <EmptyTitle>Belum ada pengaduan</EmptyTitle>
          <EmptyDescription>
            Ketuk tombol Lapor di pojok kanan atas untuk mengirim pengaduan ke RT atau RW.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    ) : (
      <div className="flex flex-col gap-2.5">
        {myReports.map((item) => (
          <PengaduanCompactCard key={item.id} item={item} mode="mine" />
        ))}
      </div>
    );
  }

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="gap-3.5">
      <TabsList className="w-full">
        <TabsTrigger value="mine" className="flex-1">
          Laporan Saya ({myReports.length})
        </TabsTrigger>
        <TabsTrigger value="masuk" className="flex-1">
          Masuk{openInboxCount > 0 ? ` (${openInboxCount})` : ""}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="mine">
        {myReports.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MessageSquareWarning />
              </EmptyMedia>
              <EmptyTitle>Belum ada pengaduan</EmptyTitle>
              <EmptyDescription>
                Ketuk tombol Lapor untuk membuat pengaduan baru.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-2.5">
            {myReports.map((item) => (
              <PengaduanCompactCard key={item.id} item={item} mode="mine" />
            ))}
          </div>
        )}
      </TabsContent>

      <TabsContent value="masuk">
        {inbox.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Inbox />
              </EmptyMedia>
              <EmptyTitle>Belum ada pengaduan masuk</EmptyTitle>
              <EmptyDescription>
                Laporan warga yang ditujukan ke wilayah Anda akan muncul di sini.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-2.5">
            {inbox.map((item) => (
              <PengaduanCompactCard key={item.id} item={item} mode="inbox" />
            ))}
          </div>
        )}
      </TabsContent>
    </Tabs>
  );
}
