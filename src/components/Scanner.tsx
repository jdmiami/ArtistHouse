"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import { haptic } from "@/lib/native";

/** Reads a QR code from the camera. Only links to this app's own pages are followed. */
export function Scanner() {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"starting" | "scanning" | "error">("starting");
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const handle = (text: string) => {
      try {
        const u = new URL(text, window.location.href);
        if (u.origin === window.location.origin && u.pathname.startsWith("/")) {
          stopped = true;
          haptic("success");
          router.replace(u.pathname + u.search);
          return true;
        }
      } catch {}
      setMsg("That code isn't an Artist House room tag.");
      return false;
    };

    const tick = () => {
      if (stopped) return;
      const v = video.current;
      if (v && ctx && v.readyState >= 2 && v.videoWidth) {
        // Scan a centred square at modest resolution: fast enough on old phones.
        const side = Math.min(v.videoWidth, v.videoHeight);
        const size = Math.min(640, side);
        canvas.width = size;
        canvas.height = size;
        ctx.drawImage(v, (v.videoWidth - side) / 2, (v.videoHeight - side) / 2, side, side, 0, 0, size, size);
        const code = jsQR(ctx.getImageData(0, 0, size, size).data, size, size, { inversionAttempts: "dontInvert" });
        if (code?.data && handle(code.data)) return;
      }
      raf = requestAnimationFrame(tick);
    };

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        const v = video.current!;
        v.srcObject = stream;
        await v.play().catch(() => {});
        setState("scanning");
        raf = requestAnimationFrame(tick);
      } catch (e) {
        setState("error");
        const n = (e as Error).name;
        setMsg(
          n === "NotAllowedError"
            ? "Camera blocked. Allow the camera for Artist House in your settings, or just point your phone's camera app at the tag."
            : "No camera here. Point your phone's camera app at the tag instead. It opens the room page.",
        );
      }
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [router]);

  return (
    <div className="space-y-3">
      <div className="polaroid tape relative mx-auto mt-4 max-w-md -rotate-1">
      <div className="relative aspect-square w-full overflow-hidden rounded-[2px] bg-black">
        <video ref={video} className="h-full w-full object-cover" playsInline muted aria-label="Camera view" />
        <div className="pointer-events-none absolute inset-[14%] rounded-[4px] border-[3px] border-dashed border-[#fbf7ee]" aria-hidden />
        {state === "starting" && <p className="absolute inset-0 grid place-items-center text-sm text-white">Starting the camera…</p>}
      </div>
      <p className="marker mt-2.5 text-center text-lg leading-none">Room tag goes here</p>
      </div>
      {state === "scanning" && <p className="text-center text-sm text-muted" role="status">Hold the tag inside the square.</p>}
      {msg && <p role="alert" className="tile p-3 text-sm">{msg}</p>}
    </div>
  );
}
