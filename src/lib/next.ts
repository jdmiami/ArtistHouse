/** A same-site path to return to after signing in, or null. Rejects anything that could leave the site ("//x", "/\x", "http:"). */
export function safeNext(v: string | null | undefined): string | null {
  if (!v || v.length > 300 || !v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\")) return null;
  if (/[\u0000-\u001f]/.test(v) || /^\/(login|join|setup|api)\b/.test(v)) return null;
  return v;
}
