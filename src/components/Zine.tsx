import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { printOf } from "@/lib/theme";

/** Every page opens the same way: hand-lettered title with its one action beside it, then a line that runs the full width. */
export function PageHead({ title, sub, action, kicker }: { title: ReactNode; sub?: ReactNode; action?: ReactNode; kicker?: ReactNode }) {
  return (
    <header>
      {kicker && <p className="pixel mb-1 text-[10px] text-pink">{kicker}</p>}
      <div className="flex min-h-10 items-center justify-between gap-3">
        <h1 className="riso min-w-0 text-[2rem] md:text-[2.6rem]">{title}</h1>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {sub && <p className="mt-1.5 max-w-2xl text-sm text-muted">{sub}</p>}
    </header>
  );
}

export const BackLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="btn btn-ghost btn-sm -ml-2"><ArrowLeft size={14} /> {children}</Link>
);

/** A flat block of riso ink with a halftone fade: the picture half of a poster. */
export function InkBlock({ color, className = "", children }: { color: string; className?: string; children?: ReactNode }) {
  return <div className={`ink-block ${className}`} style={{ "--c": printOf(color) } as React.CSSProperties}>{children}</div>;
}

/** Numbers in one ruled strip, like the stub of a ticket. */
export function Stub({ cells, className = "grid-cols-3" }: { cells: { label: string; value: ReactNode }[]; className?: string }) {
  return (
    <dl className={`stub grid ${className}`}>
      {cells.map((c) => (
        <div key={c.label} className="p-2.5 sm:p-3">
          <dt className="pixel text-[9.5px] tracking-[.06em] text-muted">{c.label}</dt>
          <dd className="mt-0.5 font-bold">{c.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
