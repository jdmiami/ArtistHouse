"use client";
import { startTransition, useActionState, type FormEvent } from "react";
import { isNetworkError } from "@/lib/offlineQueue";

type S = { error?: string; ok?: string } | undefined;
type Stamped = ({ error?: string; ok?: string; at: number }) | undefined;

/**
 * React 19 resets uncontrolled forms after every action — which wipes what people typed when there's an error.
 * This keeps values on error; on success `resetKey` changes so you can remount (clear) the form.
 */
export function useKeepForm(action: (prev: S, f: FormData) => Promise<S>) {
  const [state, dispatch, pending] = useActionState<Stamped, FormData>(async (prev, f) => {
    try {
      return { ...(await action(prev, f)), at: Date.now() };
    } catch (e) {
      // No signal: say so and keep what was typed, instead of crashing into the error page.
      if (isNetworkError(e)) return { error: "Couldn't reach the house — you seem to be offline. Try again when you have signal.", at: Date.now() };
      throw e;
    }
  }, undefined);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => dispatch(fd));
  };
  return { state, onSubmit, pending, resetKey: state?.ok ? state.at : 0 };
}
