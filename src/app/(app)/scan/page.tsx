import Link from "next/link";
import { requireMe } from "@/lib/session";
import { Scanner } from "@/components/Scanner";

export const metadata = { title: "Scan a room tag" };

export default async function ScanPage() {
  await requireMe();
  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold">Scan a room tag</h1>
        <p className="text-sm text-muted">Point the camera at a room&apos;s QR sticker. No tags yet? <Link href="/rooms" className="text-lime underline-offset-4 hover:underline">Print them here</Link>.</p>
      </header>
      <Scanner />
    </div>
  );
}
