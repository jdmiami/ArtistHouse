import Link from "next/link";

export function LegalShell({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="safe-top mx-auto max-w-2xl px-5 py-10">
      <Link href="/" className="-my-3 inline-block py-3 text-sm text-muted">← Back to the house</Link>
      <p className="pixel mt-6 text-[11px] uppercase tracking-widest text-pink">Make Artist House Great Again</p>
      <h1 className="riso mt-2 text-4xl">{title}</h1>
      <p className="mt-1 text-sm text-muted">Last updated {updated}</p>
      <div className="legal mt-8 space-y-6 text-[15px] leading-relaxed [&_h2]:mb-2 [&_h2]:text-2xl [&_h2]:leading-tight [&_h2]:[font-family:var(--font-marker)] [&_li]:ml-5 [&_li]:list-disc [&_a]:text-lime [&_a]:underline">{children}</div>
    </main>
  );
}

export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "";
