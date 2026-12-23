export function AuthShell({ title, subtitle, emoji = "🏠", children }: { title: string; subtitle?: string; emoji?: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-4 py-10">
      <div className="mb-8 text-center">
        <div className="sticker mb-4 h-20 w-20 text-4xl">{emoji}</div>
        <p className="pixel text-[11px] uppercase tracking-widest text-pink">Make Artist House Great Again</p>
        <h1 className="mt-2 riso text-4xl sm:text-5xl">{title}</h1>
        {subtitle && <p className="mt-2 text-muted">{subtitle}</p>}
      </div>
      {children}
    </main>
  );
}
