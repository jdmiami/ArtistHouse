"use client";
import { useFormStatus } from "react-dom";

export function SubmitButton({ children, className = "btn btn-primary", pendingText, pending: forced }: { children: React.ReactNode; className?: string; pendingText?: string; pending?: boolean }) {
  const status = useFormStatus();
  const pending = forced ?? status.pending;
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? pendingText ?? "…" : children}
    </button>
  );
}

export function FormMessage({ state }: { state?: { error?: string; ok?: string } }) {
  if (!state?.error && !state?.ok) return null;
  return (
    <p role="status" className={`text-sm font-medium animate-pop ${state.error ? "text-red" : "text-lime"}`}>
      {state.error ?? state.ok}
    </p>
  );
}
