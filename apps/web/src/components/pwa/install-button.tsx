"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    __desaDeferredPrompt?: BeforeInstallPromptEvent | null;
  }
}

const PROMPT_UPDATED_EVENT = "desa-install-prompt-updated";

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
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Abaikan jika browser tidak mendukung Service Worker
      });
    }

    if (window.__desaDeferredPrompt) {
      setDeferredPrompt(window.__desaDeferredPrompt);
    }

    const syncPrompt = () => {
      setDeferredPrompt(window.__desaDeferredPrompt ?? null);
    };

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      window.__desaDeferredPrompt = event as BeforeInstallPromptEvent;
      window.dispatchEvent(new Event(PROMPT_UPDATED_EVENT));
    };

    const handleAppInstalled = () => {
      window.__desaDeferredPrompt = null;
      window.dispatchEvent(new Event(PROMPT_UPDATED_EVENT));
      setStatusMessage("Aplikasi berhasil dipasang di perangkat Anda.");
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    window.addEventListener(PROMPT_UPDATED_EVENT, syncPrompt);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
      window.removeEventListener(PROMPT_UPDATED_EVENT, syncPrompt);
    };
  }, []);

  async function handleInstallClick() {
    const activePrompt = deferredPrompt ?? window.__desaDeferredPrompt;
    if (activePrompt) {
      await activePrompt.prompt();
      const choice = await activePrompt.userChoice;
      if (choice.outcome === "accepted") {
        setStatusMessage(
          "Aplikasi mulai dipasang. Periksa layar utama HP Anda."
        );
      }
      window.__desaDeferredPrompt = null;
      window.dispatchEvent(new Event(PROMPT_UPDATED_EVENT));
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
