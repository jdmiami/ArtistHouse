"use client";
import { LogOut } from "lucide-react";
import { logout } from "@/app/actions";
import { clearOfflineData } from "./Offline";

export function SignOut({ className, size = 14 }: { className?: string; size?: number }) {
  return (
    <form action={logout} onSubmit={clearOfflineData}>
      <button className={className ?? "btn btn-ghost btn-sm w-full justify-start text-muted"}>
        <LogOut size={size} /> <span className="flex-1 text-left">Sign out</span>
      </button>
    </form>
  );
}
