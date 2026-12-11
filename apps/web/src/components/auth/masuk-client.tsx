"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { XCircle } from "lucide-react";
import { useAutoDismissFeedback } from "@/hooks/use-auto-dismiss-feedback";
import { DesaAppsLogo } from "@/components/brand/desa-apps-logo";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";

export function MasukClient() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useAutoDismissFeedback<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const result = await signIn("credentials", {
        email: email.trim(),
        password,
        redirect: false,
      });

      if (!result || result.error || result.ok === false) {
        setErrorMessage(
          "Email atau kata sandi belum cocok, atau pendaftaran KK Anda belum disetujui RT dan RW."
        );
        return;
      }

      router.push("/beranda");
      router.refresh();
    } catch (error) {
      console.error("[Login] Unexpected sign-in error:", error);
      setErrorMessage(
        "Gagal terhubung ke server. Periksa koneksi internet Anda, lalu coba lagi."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-between bg-background px-4 pt-6 pb-24">
      <div className="flex flex-col gap-5">
        <header className="flex flex-col gap-2.5">
          <DesaAppsLogo size={34} />
          <div className="flex flex-col gap-1">
            <h1 className="text-base font-bold tracking-tight">
              Masuk ke Akun Warga
            </h1>
            <p className="text-xs text-muted-foreground">
              Gunakan email dan kata sandi keluarga Anda.
            </p>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <FieldGroup className="gap-3.5">
            <Field data-invalid={Boolean(errorMessage)}>
              <FieldLabel htmlFor="email">Alamat Email</FieldLabel>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="ahmad.santoso@email.com"
                aria-invalid={Boolean(errorMessage)}
              />
            </Field>

            <Field data-invalid={Boolean(errorMessage)}>
              <FieldLabel htmlFor="password">Kata Sandi</FieldLabel>
              <PasswordInput
                id="password"
                name="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Masukkan kata sandi"
                aria-invalid={Boolean(errorMessage)}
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
            <span>{isSubmitting ? "Memproses..." : "Masuk"}</span>
          </Button>

          <Button asChild variant="link" className="w-full">
            <Link href="/ubah-sandi">Lupa Kata Sandi?</Link>
          </Button>
        </form>

        <Separator />

        <div className="flex flex-col gap-2.5 text-center">
          <p className="text-sm text-muted-foreground">Belum terdaftar di RW?</p>
          <Button asChild variant="outline" size="lg" className="w-full">
            <Link href="/daftar">Daftar Kartu Keluarga Baru</Link>
          </Button>
          <Button asChild variant="link" className="w-full">
            <Link href="/status-pendaftaran">Cek Status Pendaftaran KK</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
