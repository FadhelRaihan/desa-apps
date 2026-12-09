"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export function LogoutButton() {
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);
    await signOut({ callbackUrl: "/masuk" });
  }

  return (
    <Button
      type="button"
      variant="destructive"
      size="lg"
      disabled={isLoggingOut}
      onClick={handleLogout}
      className="w-full"
    >
      {isLoggingOut ? (
        <Spinner data-icon="inline-start" />
      ) : (
        <LogOut data-icon="inline-start" />
      )}
      <span>{isLoggingOut ? "Keluar..." : "Keluar dari Akun"}</span>
    </Button>
  );
}
