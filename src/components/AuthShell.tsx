export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-4 py-10">
      <div className="mb-8 text-center">
        <div className="mb-3 text-5xl animate-float">🏠</div>
        <p className="pixel text-[11px] uppercase tracking-widest text-pink">Make Artist House Great Again</p>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 text-muted">{subtitle}</p>}
      </div>
      {children}
    </main>
  );
}
