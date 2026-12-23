"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { applicationStatus, withdrawApplication } from "@/app/join-actions";
import { clearOfflineData } from "@/components/Offline";
import { haptic } from "@/lib/native";

/** Checks every few seconds (and whenever the screen comes back) until a host decides. */
export function WaitingPoll() {
  const router = useRouter();
  const last = useRef<string | null>(null);
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const s = await applicationStatus();
        if (!alive) return;
        if (s === "member") {
          haptic("heavy");
          try {
            sessionStorage.removeItem("ah-join-resident");
            sessionStorage.removeItem("ah-join-applicant");
          } catch {}
          router.replace("/");
          return;
        }
        if (s === "gone") return router.replace("/login");
        if (last.current && last.current !== s) router.refresh();
        last.current = s;
      } catch {}
    };
    tick();
    const id = setInterval(tick, 6000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      alive = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [router]);
  return null;
}

export function Withdraw({ label, quiet }: { label: string; quiet?: boolean }) {
  const [sure, setSure] = useState(false);
  return (
    <form action={withdrawApplication} onSubmit={clearOfflineData}>
      {sure ? (
        <button className="btn w-full border-red/40 text-red">Yes — delete it</button>
      ) : (
        <button type="button" onClick={() => setSure(true)} className={quiet ? "btn btn-ghost w-full text-sm text-muted" : "btn btn-primary w-full"}>
          {label}
        </button>
      )}
    </form>
  );
}
