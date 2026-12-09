"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface InstallButtonProps {
  label?: string;
  compact?: boolean;
  className?: string;
}

export function InstallButton({
  label = "Unduh & Pasang Aplikasi",
  compact = false,
  className,
}: InstallButtonProps) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
    };
  }, []);

  async function handleInstallClick() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setStatusMessage(
          "Aplikasi mulai dipasang. Periksa layar utama HP Anda."
        );
      }
      setDeferredPrompt(null);
      return;
    }

    const guideSection = document.getElementById("cara-pasang");
    if (guideSection) {
      guideSection.scrollIntoView({ behavior: "smooth" });
    }
    setStatusMessage(
      "Ikuti panduan pemasangan di bawah sesuai jenis HP Anda (Android atau iPhone)."
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        onClick={handleInstallClick}
        size={compact ? "sm" : "lg"}
        className={className}
      >
        <Download data-icon="inline-start" strokeWidth={2.2} />
        <span>{label}</span>
      </Button>
      {statusMessage && !compact && (
        <p className="text-xs text-primary" role="status">
          {statusMessage}
        </p>
      )}
    </div>
  );
}
