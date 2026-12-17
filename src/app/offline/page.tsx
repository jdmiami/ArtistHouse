import { AuthShell } from "@/components/AuthShell";
import { RetryButton } from "./RetryButton";

export const metadata = { title: "Offline — Artist House" };

export default function Offline() {
  return (
    <AuthShell title="You're offline" subtitle="No signal in this corner of the house.">
      <div className="card p-6 text-center">
        <p className="text-5xl">📡</p>
        <p className="mt-3 text-sm text-muted">
          This page wasn&apos;t saved on your phone yet. Pages you&apos;ve opened before still work offline, and hours you log are kept and sent when you&apos;re back.
        </p>
        <RetryButton />
      </div>
    </AuthShell>
  );
}
