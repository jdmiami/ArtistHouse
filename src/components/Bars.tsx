export function XPBar({ progress, color = "var(--lime)", height = 10 }: { progress: number; color?: string; height?: number }) {
  const p = Math.max(0, Math.min(1, progress));
  return (
    <div className="w-full overflow-hidden rounded-full bg-text/8" style={{ height }}>
      <div
        className="xp-shine h-full rounded-full transition-[width] duration-700"
        style={{ width: `${Math.max(p * 100, p > 0 ? 3 : 0)}%`, backgroundImage: `linear-gradient(90deg, ${color}, #ffffffcc, ${color})` }}
      />
    </div>
  );
}

export function Ring({ value, size = 88, stroke = 9, color = "var(--lime)", children }: { value: number; size?: number; stroke?: number; color?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--track)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          style={{ filter: `drop-shadow(0 0 6px ${color})`, transition: "stroke-dashoffset .8s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
