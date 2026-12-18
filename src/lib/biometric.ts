"use client";
import { plugin } from "./native";

/** Keychain / Keystore entry name. One per app install. */
const SERVER = "artist-house-work-exchange.vercel.app";
const BIOMETRY_CURRENT_SET = 1; // the key stops working if someone enrolls a new face or finger
const NO_PROTECTED_CREDENTIALS = "21";

type Bio = {
  isAvailable: (o?: unknown) => Promise<{ isAvailable: boolean; biometryType: number }>;
  isCredentialsSaved: (o: { server: string }) => Promise<{ isSaved: boolean }>;
  setCredentials: (o: { username: string; password: string; server: string; accessControl?: number }) => Promise<void>;
  getSecureCredentials: (o: { server: string; reason?: string; title?: string; subtitle?: string }) => Promise<{ username: string; password: string }>;
  deleteCredentials: (o: { server: string }) => Promise<void>;
};

const bio = () => plugin<Bio>("NativeBiometric");

const NAMES: Record<number, string> = { 1: "Touch ID", 2: "Face ID", 3: "fingerprint", 4: "face unlock", 5: "iris unlock", 6: "biometrics" };

/** "Face ID", "fingerprint"… or null when this phone (or this app build) can't do it. */
export async function biometricName(): Promise<string | null> {
  const b = bio();
  if (!b) return null;
  try {
    const r = await b.isAvailable({ useFallback: false });
    return r.isAvailable ? (NAMES[r.biometryType] ?? "biometrics") : null;
  } catch {
    return null;
  }
}

export async function hasSavedUnlock() {
  try {
    return !!(await bio()?.isCredentialsSaved({ server: SERVER }))?.isSaved;
  } catch {
    return false;
  }
}

export async function saveUnlock(handle: string, token: string) {
  await bio()!.setCredentials({ username: handle, password: token, server: SERVER, accessControl: BIOMETRY_CURRENT_SET });
}

/** Shows the system Face ID / fingerprint prompt. Returns null if cancelled; "gone" if the key was invalidated. */
export async function readUnlock(houseName: string): Promise<{ handle: string; token: string } | null | "gone"> {
  try {
    const c = await bio()!.getSecureCredentials({ server: SERVER, reason: `Sign in to ${houseName}`, title: "The Artist House", subtitle: `Sign in to ${houseName}` });
    return { handle: c.username, token: c.password };
  } catch (e) {
    const code = String((e as { code?: string | number }).code ?? "");
    if (code === NO_PROTECTED_CREDENTIALS) {
      await forgetUnlock();
      return "gone";
    }
    return null;
  }
}

export async function forgetUnlock() {
  try {
    await bio()?.deleteCredentials({ server: SERVER });
  } catch {}
  localStorage.removeItem("ah-bio-id");
}
