import Link from "next/link";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { ScanLine } from "lucide-react";
import { requireMe } from "@/lib/session";
import { getHouse } from "@/lib/data";
import { ZONES } from "@/lib/game";
import { NfcWriteButton, PrintButton } from "@/components/RoomTags";
import { PageHead } from "@/components/Zine";

export const metadata = { title: "Room tags" };

/** Printable QR stickers for every room, plus NFC tag writing where the phone supports it. */
export default async function RoomTagsPage() {
  await requireMe();
  const h = await getHouse();
  const hd = await headers();
  const host = hd.get("x-forwarded-host") ?? hd.get("host") ?? "theartisthouse.vercel.app";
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
      <div className="print:hidden">
        <PageHead title="Room tags" sub="Print these and stick one in each room. Point any phone camera at a tag to see that room's quests. Got NFC stickers? Write a room onto one and just tap your phone on it." />
        <div className="mt-3 flex flex-wrap gap-2">
          <PrintButton />
          <Link href="/scan" className="btn"><ScanLine size={16} /> Scan a tag</Link>
        </div>
      </div>
      <div className="room-tags grid grid-cols-2 gap-3 sm:grid-cols-3 print:grid-cols-3 print:gap-4">
        {tags.map(({ z, url, svg, open }) => (
          <figure key={z.id} className="room-tag card flex flex-col items-center gap-2 p-3 pt-2 text-center print:break-inside-avoid print:rounded-xl print:border print:border-black print:bg-white print:text-black print:shadow-none">
            <span className="h-3.5 w-3.5 rounded-full border-[1.5px] border-text/80 bg-ink print:border-black print:bg-white" aria-hidden />
            <Link href={`/rooms/${z.id}`} className="w-full" aria-label={`${z.name} room page`}>
              <div className="mx-auto w-full max-w-[180px] overflow-hidden rounded-[3px] bg-white p-1 [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
            </Link>
            <figcaption className="space-y-0.5">
              <p className="marker text-xl leading-tight">{z.name}</p>
              <p className="text-[11px] text-muted print:text-black">{z.emoji} Scan for chores here</p>
              <p className="text-[11px] text-muted print:hidden">{open ? `${open} open now` : "all clear now"}</p>
            </figcaption>
            <NfcWriteButton url={url} name={z.name} />
          </figure>
        ))}
      </div>
    </div>
  );
}
