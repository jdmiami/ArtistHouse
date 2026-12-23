import Link from "next/link";
import { requireMe } from "@/lib/session";
import { Scanner } from "@/components/Scanner";
import { PageHead } from "@/components/Zine";

export const metadata = { title: "Scan a room tag" };

export default async function ScanPage() {
  await requireMe();
  return (
    <div className="space-y-4">
      <PageHead title="Scan a room" sub={<>Point the camera at a room&apos;s QR sticker. No tags yet? <Link href="/rooms" className="font-semibold text-lime underline underline-offset-4">Print them here</Link>.</>} />
      <Scanner />
    </div>
  );
}
