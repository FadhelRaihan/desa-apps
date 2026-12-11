"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, KeyRound } from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";

export function ChangePasswordSheet() {
  const [open, setOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useAutoDismissFeedback<{
    type: "success" | "destructive";
    message: string;
  }>();

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isSubmitting) {
      return;
    }
    setOpen(nextOpen);
    if (!nextOpen) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setFeedback(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    if (!currentPassword) {
      setFeedback({
        type: "destructive",
        message: "Kata sandi lama wajib diisi.",
      });
      return;
    }

    if (newPassword.length < 8) {
      setFeedback({
        type: "destructive",
        message: "Kata sandi baru minimal 8 karakter.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setFeedback({
        type: "destructive",
        message: "Konfirmasi kata sandi baru tidak cocok.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const json = (await response.json()) as {
        ok: boolean;
        error?: string;
      };

      if (!response.ok || !json.ok) {
        setFeedback({
          type: "destructive",
          message: json.error ?? "Gagal mengubah kata sandi.",
        });
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setFeedback({
        type: "success",
        message: "Kata sandi berhasil diperbarui.",
      });
    } catch {
      setFeedback({
        type: "destructive",
        message: "Tidak dapat terhubung ke server.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-w-0 w-full"
        >
          <KeyRound data-icon="inline-start" />
          <span className="truncate">Ganti Sandi</span>
        </Button>
      </SheetTrigger>

      <SheetContent
        side="bottom"
        className="mx-auto max-h-[85dvh] max-w-md overflow-y-auto rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle>Ganti Kata Sandi</SheetTitle>
          <SheetDescription>
            Masukkan kata sandi lama dan kata sandi baru Anda.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 px-4 pb-6">
          {feedback && (
            <Alert variant={feedback.type}>
              {feedback.type === "success" && <CheckCircle2 />}
              <AlertDescription>{feedback.message}</AlertDescription>
            </Alert>
          )}

          <FieldGroup className="gap-3.5">
            <Field>
              <FieldLabel htmlFor="rw-current-password">
                Kata Sandi Lama
              </FieldLabel>
              <PasswordInput
                id="rw-current-password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="rw-new-password">
                Kata Sandi Baru
              </FieldLabel>
              <PasswordInput
                id="rw-new-password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={8}
                required
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="rw-confirm-password">
                Konfirmasi Kata Sandi Baru
              </FieldLabel>
              <PasswordInput
                id="rw-confirm-password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength={8}
                required
              />
            </Field>
          </FieldGroup>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="min-h-11 w-full"
          >
            {isSubmitting ? (
              <>
                <Spinner data-icon="inline-start" />
                Menyimpan...
              </>
            ) : (
              "Simpan Kata Sandi Baru"
            )}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
