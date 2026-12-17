import Link from "next/link";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { ScanLine } from "lucide-react";
import { requireMe } from "@/lib/session";
import { getHouse } from "@/lib/data";
import { ZONES } from "@/lib/game";
import { NfcWriteButton, PrintButton } from "@/components/RoomTags";

export const metadata = { title: "Room tags" };

/** Printable QR stickers for every room, plus NFC tag writing where the phone supports it. */
export default async function RoomTagsPage() {
  await requireMe();
  const h = await getHouse();
  const hd = await headers();
  const host = hd.get("x-forwarded-host") ?? hd.get("host") ?? "artist-house-work-exchange.vercel.app";
  const proto = host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https";
  const tags = await Promise.all(
    ZONES.map(async (z) => {
      const url = `${proto}://${host}/rooms/${z.id}`;
      const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } });
      return { z, url, svg, open: h.quests.filter((q) => q.zone === z.id && q.status !== "done").length };
    }),
  );
  return (
    <div className="space-y-4">
      <header className="print:hidden">
        <h1 className="text-2xl font-bold">Room tags</h1>
        <p className="text-sm text-muted">
          Print these and stick one in each room. Anyone can point their phone camera at a tag to see that room&apos;s quests. Got NFC stickers? Write a room onto
          one and just tap your phone on it.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <PrintButton />
          <Link href="/scan" className="btn"><ScanLine size={16} /> Scan a tag</Link>
        </div>
      </header>
      <div className="room-tags grid grid-cols-2 gap-3 sm:grid-cols-3 print:grid-cols-3 print:gap-4">
        {tags.map(({ z, url, svg, open }) => (
          <figure key={z.id} className="room-tag card flex flex-col items-center gap-2 p-3 text-center print:break-inside-avoid print:rounded-xl print:border print:border-black print:bg-white print:text-black print:shadow-none">
            <Link href={`/rooms/${z.id}`} className="w-full" aria-label={`${z.name} room page`}>
              <div className="mx-auto w-full max-w-[180px] overflow-hidden rounded-lg bg-white p-1 [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
            </Link>
            <figcaption className="space-y-0.5">
              <p className="text-lg font-bold">{z.emoji} {z.name}</p>
              <p className="text-[11px] text-muted print:text-black">Scan for chores here</p>
              <p className="text-[11px] text-muted print:hidden">{open ? `${open} open now` : "all clear now"}</p>
            </figcaption>
            <NfcWriteButton url={url} name={z.name} />
          </figure>
        ))}
      </div>
    </div>
  );
}
