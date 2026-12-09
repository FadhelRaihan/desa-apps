"use client";

import { useState } from "react";
import Link from "next/link";
import type { Role } from "@prisma/client";
import { ChevronRight, FileText, Inbox } from "lucide-react";
import { formatSuratStatus } from "@/lib/format-surat";
import { formatDateId } from "@/lib/format-warga";
import type { SuratItemDto } from "@/services/surat.service";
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

interface SuratListClientProps {
  myRequests: SuratItemDto[];
  actionQueue: SuratItemDto[];
  pendingActionCount: number;
  actorRole: Role;
  initialTab?: string;
}

function SuratCompactCard({
  item,
  mode,
}: {
  item: SuratItemDto;
  mode: "mine" | "queue";
}) {
  const statusInfo = formatSuratStatus(item.status);
  const subtitle =
    mode === "queue"
      ? `${item.user.nama_lengkap} · RT ${String(item.user.rt.nomor_rt).padStart(2, "0")}`
      : item.keperluan;

  return (
    <Link href={`/surat/${item.id}`} className="block">
      <Card className="py-3 transition-[background-color,transform] duration-150 hover:bg-muted active:scale-[0.99]">
        <CardHeader className="gap-1.5 px-3.5">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="truncate text-sm">
              {item.jenis_surat.nama}
            </CardTitle>
            <div className="flex shrink-0 items-center gap-1.5">
              <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
              <ChevronRight className="size-4 text-muted-foreground" />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <CardDescription className="line-clamp-1 text-xs">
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

export function SuratListClient({
  myRequests,
  actionQueue,
  pendingActionCount,
  actorRole,
  initialTab,
}: SuratListClientProps) {
  const hasQueueTab =
    actorRole === "RT" || actorRole === "RW" || actorRole === "SEKRETARIS";
  const defaultTab =
    hasQueueTab && initialTab === "antrean" ? "antrean" : "mine";
  const [activeTab, setActiveTab] = useState<string>(defaultTab);

  if (!hasQueueTab) {
    return myRequests.length === 0 ? (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileText />
          </EmptyMedia>
          <EmptyTitle>Belum ada pengajuan surat</EmptyTitle>
          <EmptyDescription>
            Ketuk tombol Ajukan di pojok kanan atas untuk membuat pengajuan surat baru.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    ) : (
      <div className="flex flex-col gap-2.5">
        {myRequests.map((item) => (
          <SuratCompactCard key={item.id} item={item} mode="mine" />
        ))}
      </div>
    );
  }

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="gap-3.5">
      <TabsList className="w-full">
        <TabsTrigger value="mine" className="flex-1">
          Surat Saya ({myRequests.length})
        </TabsTrigger>
        <TabsTrigger value="antrean" className="flex-1">
          Antrean{pendingActionCount > 0 ? ` (${pendingActionCount})` : ""}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="mine">
        {myRequests.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FileText />
              </EmptyMedia>
              <EmptyTitle>Belum ada pengajuan surat</EmptyTitle>
              <EmptyDescription>
                Ketuk tombol Ajukan di pojok kanan atas untuk membuat pengajuan baru.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-2.5">
            {myRequests.map((item) => (
              <SuratCompactCard key={item.id} item={item} mode="mine" />
            ))}
          </div>
        )}
      </TabsContent>

      <TabsContent value="antrean">
        {actionQueue.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Inbox />
              </EmptyMedia>
              <EmptyTitle>Antrean tugas kosong</EmptyTitle>
              <EmptyDescription>
                Belum ada pengajuan surat yang perlu ditindaklanjuti saat ini.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-2.5">
            {actionQueue.map((item) => (
              <SuratCompactCard key={item.id} item={item} mode="queue" />
            ))}
          </div>
        )}
      </TabsContent>
    </Tabs>
  );
}
