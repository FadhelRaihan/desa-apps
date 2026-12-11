"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Spinner } from "@/components/ui/spinner";

export default function UbahSandiPage() {
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMessage, setErrorMessage] = useAutoDismissFeedback<string>();
  const [submittedApprover, setSubmittedApprover] = useState<"RT" | "RW" | null>(
    null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (newPassword.length < 6) {
      setErrorMessage("Kata sandi baru minimal 6 karakter.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/password-reset-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          newPassword,
        }),
      });

      const json = (await response.json()) as {
        ok: boolean;
        data?: { approver_role: "RT" | "RW" };
        error?: string;
      };

      if (!response.ok || !json.ok || !json.data) {
        setErrorMessage(
          json.error ?? "Permintaan ubah kata sandi gagal dikirim."
        );
        return;
      }

      setSubmittedApprover(json.data.approver_role);
    } catch {
      setErrorMessage("Gagal terhubung ke server. Coba lagi beberapa saat.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-background px-4 pt-5 pb-24">
      <div className="mb-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/masuk">
            <ArrowLeft data-icon="inline-start" />
            <span>Kembali ke Masuk</span>
          </Link>
        </Button>
      </div>

      <header className="mb-4 flex flex-col gap-1">
        <h1 className="text-base font-bold tracking-tight">
          Ajukan Ubah Kata Sandi
        </h1>
        <p className="text-xs text-muted-foreground">
          Disetujui Ketua RT (warga) atau Ketua RW (pengurus), tanpa OTP.
        </p>
      </header>

      {submittedApprover ? (
        <Card className="gap-4 py-4">
          <CardContent className="px-4">
            <Alert variant="success">
              <CheckCircle2 />
              <AlertDescription className="text-xs">
                Permintaan ubah kata sandi telah dikirim ke{" "}
                <strong>
                  {submittedApprover === "RT" ? "Ketua RT" : "Ketua RW"}
                </strong>
                . Setelah disetujui, silakan masuk menggunakan kata sandi baru
                Anda.
              </AlertDescription>
            </Alert>
          </CardContent>
          <CardFooter className="px-4">
            <Button asChild size="lg" className="w-full">
              <Link href="/masuk">Kembali ke Halaman Masuk</Link>
            </Button>
          </CardFooter>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <FieldGroup className="gap-3.5">
            <Field>
              <FieldLabel htmlFor="email">Email Terdaftar</FieldLabel>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="nama@email.com"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="newPassword">
                Kata Sandi Baru (min. 6 karakter)
              </FieldLabel>
              <PasswordInput
                id="newPassword"
                required
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                placeholder="Masukkan kata sandi baru"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="confirmPassword">
                Ulangi Kata Sandi Baru
              </FieldLabel>
              <PasswordInput
                id="confirmPassword"
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Ketik ulang kata sandi baru"
              />
            </Field>
          </FieldGroup>

          {errorMessage && (
            <Alert variant="destructive">
              <XCircle />
              <AlertDescription className="text-xs">
                {errorMessage}
              </AlertDescription>
            </Alert>
          )}

          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting}
            className="w-full"
          >
            {isSubmitting && <Spinner data-icon="inline-start" />}
            <span>
              {isSubmitting
                ? "Mengirim Permintaan..."
                : "Kirim Permintaan Ubah Sandi"}
            </span>
          </Button>
        </form>
      )}
    </main>
  );
}
