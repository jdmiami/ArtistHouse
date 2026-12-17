"use client";
import { useEffect, useState } from "react";
import { Nfc, Printer } from "lucide-react";
import { haptic } from "@/lib/native";

export function PrintButton() {
  return (
    <button type="button" className="btn btn-primary" onClick={() => window.print()}>
      <Printer size={16} /> Print tags
    </button>
  );
}

type NDEF = new () => { write: (m: { records: { recordType: string; data: string }[] }) => Promise<void> };

/** Writes the room link onto an NFC sticker. Only Chrome on Android can do this from a web page; elsewhere use any NFC writer app. */
export function NfcWriteButton({ url, name }: { url: string; name: string }) {
  const [can, setCan] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setCan("NDEFReader" in window), 0);
    return () => clearTimeout(t);
  }, []);
  if (!can) return null;
  const write = async () => {
    setMsg("Hold an NFC sticker to the back of your phone…");
    try {
      const Reader = (window as unknown as { NDEFReader: NDEF }).NDEFReader;
      await new Reader().write({ records: [{ recordType: "url", data: url }] });
      haptic("success");
      setMsg(`Done — that sticker now opens the ${name}.`);
    } catch (e) {
      setMsg((e as Error).name === "NotAllowedError" ? "NFC permission was refused." : "Couldn't write the tag. Try again.");
    }
  };
  return (
    <div className="w-full print:hidden">
      <button type="button" className="btn btn-sm w-full" onClick={write}>
        <Nfc size={14} /> Write NFC tag
      </button>
      {msg && <p role="status" className="mt-1 text-[11px] text-muted">{msg}</p>}
    </div>
  );
}
