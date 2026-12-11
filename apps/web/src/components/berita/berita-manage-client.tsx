"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Newspaper, Pencil, Plus, Trash2, X } from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import { formatDateId } from "@/lib/format-warga";
import type { BeritaItemDto } from "@/services/berita.service";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_GALERI_PHOTOS = 5;

interface BeritaManageClientProps {
  initialItems: BeritaItemDto[];
}

export function BeritaManageClient({ initialItems }: BeritaManageClientProps) {
  const router = useRouter();
  const [items, setItems] = useState<BeritaItemDto[]>(initialItems);
  const [feedback, setFeedback] = useAutoDismissFeedback<{
    type: "success" | "destructive";
    message: string;
  }>();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BeritaItemDto | null>(null);
  const [judul, setJudul] = useState("");
  const [konten, setKonten] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [removeThumbnail, setRemoveThumbnail] = useState(false);
  const [galeriFiles, setGaleriFiles] = useState<File[]>([]);
  const [removedGaleriUrls, setRemovedGaleriUrls] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formError, setFormError] = useAutoDismissFeedback<string>();
  const [isBusy, setIsBusy] = useState(false);

  async function refreshList() {
    const response = await fetch("/api/berita?scope=manage");
    const json = (await response.json()) as {
      ok: boolean;
      data?: BeritaItemDto[];
    };
    if (response.ok && json.ok && json.data) {
      setItems(json.data);
    }
    router.refresh();
  }

  function openCreateSheet() {
    setEditingItem(null);
    setJudul("");
    setKonten("");
    setIsPublished(true);
    setThumbnailFile(null);
    setRemoveThumbnail(false);
    setGaleriFiles([]);
    setRemovedGaleriUrls([]);
    setConfirmDelete(false);
    setFormError(null);
    setSheetOpen(true);
  }

  function openEditSheet(item: BeritaItemDto) {
    if (!item.can_edit) {
      router.push(`/berita/${item.id}`);
      return;
    }
    setEditingItem(item);
    setJudul(item.judul);
    setKonten(item.konten);
    setIsPublished(item.is_published);
    setThumbnailFile(null);
    setRemoveThumbnail(false);
    setGaleriFiles([]);
    setRemovedGaleriUrls([]);
    setConfirmDelete(false);
    setFormError(null);
    setSheetOpen(true);
  }

  function handleSheetOpenChange(nextOpen: boolean) {
    if (!nextOpen && isBusy) {
      return;
    }
    setSheetOpen(nextOpen);
    if (!nextOpen) {
      setConfirmDelete(false);
      setFormError(null);
    }
  }

  function handleThumbnailChange(event: React.ChangeEvent<HTMLInputElement>) {
    setFormError(null);
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setThumbnailFile(null);
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setThumbnailFile(null);
      setFormError("Ukuran gambar thumbnail maksimal 5MB.");
      return;
    }
    const ext = file.name.toLowerCase().split(".").pop() ?? "";
    if (!["jpg", "jpeg", "png"].includes(ext)) {
      setThumbnailFile(null);
      setFormError("Format gambar thumbnail harus JPG atau PNG.");
      return;
    }
    setThumbnailFile(file);
    setRemoveThumbnail(false);
  }

  const remainingExistingGaleri = (editingItem?.galeri_urls ?? []).filter(
    (url) => !removedGaleriUrls.includes(url)
  );
  const totalGaleriCount = remainingExistingGaleri.length + galeriFiles.length;

  function handleGaleriChange(event: React.ChangeEvent<HTMLInputElement>) {
    setFormError(null);
    const picked = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (picked.length === 0) {
      return;
    }

    if (totalGaleriCount + picked.length > MAX_GALERI_PHOTOS) {
      setFormError(`Total foto isi berita maksimal ${MAX_GALERI_PHOTOS} foto.`);
      return;
    }

    for (const file of picked) {
      if (file.size > MAX_IMAGE_BYTES) {
        setFormError(`Ukuran foto "${file.name}" melebihi batas maksimal 5MB.`);
        return;
      }
      const ext = file.name.toLowerCase().split(".").pop() ?? "";
      if (!["jpg", "jpeg", "png"].includes(ext)) {
        setFormError(`Foto "${file.name}" harus berformat JPG atau PNG.`);
        return;
      }
    }

    setGaleriFiles((prev) => [...prev, ...picked]);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (judul.trim().length < 5) {
      setFormError("Judul berita minimal 5 karakter.");
      return;
    }
    if (konten.trim().length < 20) {
      setFormError("Isi berita minimal 20 karakter.");
      return;
    }

    setIsBusy(true);
    try {
      const formData = new FormData();
      formData.append("judul", judul.trim());
      formData.append("konten", konten.trim());
      formData.append("isPublished", String(isPublished));
      if (removeThumbnail) {
        formData.append("removeThumbnail", "true");
      }
      if (thumbnailFile) {
        formData.append("thumbnail", thumbnailFile);
      }
      for (const url of removedGaleriUrls) {
        formData.append("removeGaleriUrls", url);
      }
      for (const file of galeriFiles) {
        formData.append("galeri", file);
      }

      const url = editingItem ? `/api/berita/${editingItem.id}` : "/api/berita";
      const method = editingItem ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        body: formData,
      });
      const json = (await response.json()) as { ok: boolean; error?: string };

      if (!response.ok || !json.ok) {
        setFormError(json.error ?? "Gagal menyimpan berita.");
        return;
      }

      setSheetOpen(false);
      setFeedback({
        type: "success",
        message: editingItem
          ? "Berita berhasil diperbarui."
          : isPublished
            ? "Berita berhasil diterbitkan."
            : "Berita disimpan sebagai draft.",
      });
      await refreshList();
    } catch {
      setFormError("Tidak dapat terhubung ke server.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleDelete() {
    if (!editingItem) {
      return;
    }
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setIsBusy(true);
    setFormError(null);
    try {
      const response = await fetch(`/api/berita/${editingItem.id}`, {
        method: "DELETE",
      });
      const json = (await response.json()) as { ok: boolean; error?: string };

      if (!response.ok || !json.ok) {
        setFormError(json.error ?? "Gagal menghapus berita.");
        return;
      }

      setSheetOpen(false);
      setFeedback({
        type: "success",
        message: "Berita berhasil dihapus.",
      });
      await refreshList();
    } catch {
      setFormError("Tidak dapat terhubung ke server.");
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {feedback && (
        <Alert variant={feedback.type}>
          <AlertDescription>{feedback.message}</AlertDescription>
        </Alert>
      )}

      <Button
        type="button"
        onClick={openCreateSheet}
        className="min-h-11 w-full"
      >
        <Plus />
        Buat Berita Baru
      </Button>

      {items.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Newspaper />
            </EmptyMedia>
            <EmptyTitle>Belum ada berita</EmptyTitle>
            <EmptyDescription>
              Ketuk tombol di atas untuk menulis berita atau pengumuman RW.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-2.5">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openEditSheet(item)}
              className="w-full text-left"
            >
              <Card className="py-3 transition-[background-color,transform] duration-150 hover:bg-muted active:scale-[0.99]">
                <CardHeader className="gap-1.5 px-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="truncate">{item.judul}</CardTitle>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Badge
                        variant={item.is_published ? "success" : "warning"}
                      >
                        {item.is_published ? "Terbit" : "Draft"}
                      </Badge>
                      {item.can_edit && (
                        <Pencil className="size-3.5 text-muted-foreground" />
                      )}
                    </div>
                  </div>
                  <CardDescription className="truncate text-xs">
                    {item.author.nama_lengkap} ·{" "}
                    {formatDateId(item.published_at ?? item.created_at)}
                  </CardDescription>
                </CardHeader>
              </Card>
            </button>
          ))}
        </div>
      )}

      <Sheet open={sheetOpen} onOpenChange={handleSheetOpenChange}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] max-w-md overflow-y-auto rounded-t-2xl"
        >
          <SheetHeader>
            <SheetTitle>
              {editingItem ? "Edit Berita" : "Buat Berita Baru"}
            </SheetTitle>
            <SheetDescription>
              Berita berstatus terbit akan langsung tampil di halaman warga.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-4 px-4 pb-6"
          >
            {formError && (
              <Alert variant="destructive">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}

            <FieldGroup className="gap-3.5">
              <Field>
                <FieldLabel htmlFor="berita-judul">Judul Berita</FieldLabel>
                <Input
                  id="berita-judul"
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  maxLength={150}
                  placeholder="Contoh: Jadwal Kerja Bakti Lingkungan Minggu Ini"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="berita-konten">Isi Berita</FieldLabel>
                <Textarea
                  id="berita-konten"
                  rows={5}
                  value={konten}
                  onChange={(e) => setKonten(e.target.value)}
                  maxLength={10000}
                  placeholder="Tuliskan informasi lengkap untuk warga..."
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="berita-thumbnail">
                  Foto Sampul / Thumbnail (Opsional)
                </FieldLabel>
                <Input
                  id="berita-thumbnail"
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  onChange={handleThumbnailChange}
                  className="min-h-11 pt-2"
                />
                {thumbnailFile ? (
                  <FieldDescription>
                    Dipilih: {thumbnailFile.name}
                  </FieldDescription>
                ) : (
                  editingItem?.thumbnail_url &&
                  !removeThumbnail && (
                    <div className="flex items-center justify-between gap-2">
                      <FieldDescription>
                        Thumbnail lama masih terpasang.
                      </FieldDescription>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setRemoveThumbnail(true)}
                      >
                        Hapus Gambar
                      </Button>
                    </div>
                  )
                )}
              </Field>

              <Field>
                <FieldLabel htmlFor="berita-galeri">
                  Foto Isi Berita (Opsional, maks. {MAX_GALERI_PHOTOS} foto)
                </FieldLabel>
                <Input
                  id="berita-galeri"
                  type="file"
                  multiple
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  disabled={totalGaleriCount >= MAX_GALERI_PHOTOS}
                  onChange={handleGaleriChange}
                  className="min-h-11 pt-2"
                />
                <FieldDescription>
                  {totalGaleriCount}/{MAX_GALERI_PHOTOS} foto terpasang (JPG/PNG, maks. 5MB/foto).
                </FieldDescription>

                {remainingExistingGaleri.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {remainingExistingGaleri.map((url, idx) => (
                      <div
                        key={url}
                        className="relative overflow-hidden rounded-lg border border-border"
                      >
                        <img
                          src={url}
                          alt={`Foto isi ${idx + 1}`}
                          className="aspect-square w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setRemovedGaleriUrls((prev) => [...prev, url])
                          }
                          aria-label="Hapus foto isi"
                          className="absolute top-1 right-1 flex size-6 items-center justify-center rounded-full bg-background/90 text-destructive shadow-xs"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {galeriFiles.length > 0 && (
                  <div className="flex flex-col gap-1.5 pt-1">
                    {galeriFiles.map((file, index) => (
                      <div
                        key={`${file.name}-${index}`}
                        className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-1.5 text-xs"
                      >
                        <span className="truncate">{file.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setGaleriFiles((prev) =>
                              prev.filter((_, i) => i !== index)
                            )
                          }
                          aria-label="Batalkan foto"
                          className="shrink-0 text-muted-foreground hover:text-destructive"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </Field>

              <div className="flex items-center justify-between rounded-lg border border-border px-3.5 py-3">
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium">Terbitkan Berita</span>
                  <span className="text-xs text-muted-foreground">
                    Nonaktifkan untuk menyimpan sebagai draft.
                  </span>
                </div>
                <Switch
                  checked={isPublished}
                  onCheckedChange={setIsPublished}
                  aria-label="Terbitkan berita"
                />
              </div>
            </FieldGroup>

            <div className="flex flex-col gap-2">
              <Button
                type="submit"
                disabled={isBusy}
                className="min-h-12 w-full"
              >
                {isBusy ? (
                  <>
                    <Spinner data-icon="inline-start" />
                    Menyimpan...
                  </>
                ) : editingItem ? (
                  "Simpan Perubahan"
                ) : (
                  "Simpan Berita"
                )}
              </Button>

              {editingItem && (
                <Button
                  type="button"
                  variant={confirmDelete ? "destructive" : "outline"}
                  disabled={isBusy}
                  onClick={handleDelete}
                  className="min-h-11 w-full"
                >
                  <Trash2 />
                  {confirmDelete
                    ? "Ketuk Lagi untuk Hapus Permanen"
                    : "Hapus Berita"}
                </Button>
              )}
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
