import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function ForbiddenPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col items-center justify-center bg-background px-4 py-6">
      <Card className="w-full border-danger-subtle-border bg-danger-subtle py-5 text-center">
        <CardHeader className="items-center px-5 text-center">
          <div className="mb-1 flex size-12 items-center justify-center rounded-full bg-danger-subtle-border/60 text-destructive">
            <ShieldAlert className="size-6" strokeWidth={2} />
          </div>
          <CardTitle className="text-base">Akses Ditolak (403)</CardTitle>
          <CardDescription>
            Halaman ini hanya tersedia untuk pengurus yang berwenang.
          </CardDescription>
        </CardHeader>
        <CardFooter className="px-5">
          <Button asChild size="lg" className="w-full">
            <Link href="/beranda">
              <ArrowLeft data-icon="inline-start" />
              <span>Kembali ke Beranda</span>
            </Link>
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
