import type { AuthResult, PaymentDTO, PiSdk } from "./types";
import "./types";

export interface PiSession {
  sdkReady: boolean;
  inPiBrowser: boolean;
  demoMode: boolean;
  user: { uid: string; username: string } | null;
  accessToken: string | null;
  status: string;
}

/** Production Mainnet app: Pi.init sandbox must be false. */
const SANDBOX = false;

export function detectPi(): PiSdk | null {
  return window.Pi ?? null;
}

export function isPiBrowser(): boolean {
  return /PiBrowser/i.test(navigator.userAgent);
}

export async function initPi(): Promise<PiSession> {
  const pi = detectPi();
  if (!pi || !isPiBrowser()) {
    return {
      sdkReady: Boolean(pi),
      inPiBrowser: false,
      demoMode: true,
      user: { uid: "guest", username: "Guest Operator" },
      accessToken: null,
      status: "Demo / Guest Mode — live Pi login needs Pi Browser, a public HTTPS URL, and wallet setup.",
    };
  }
  try {
    await pi.init({ version: "2.0", sandbox: SANDBOX });
    return {
      sdkReady: true,
      inPiBrowser: true,
      demoMode: false,
      user: null,
      accessToken: null,
      status: "Pi SDK ready (Mainnet). Authenticate to link your Pioneer username.",
    };
  } catch {
    return {
      sdkReady: false,
      inPiBrowser: false,
      demoMode: true,
      user: { uid: "guest", username: "Guest Operator" },
      accessToken: null,
      status: "Pi SDK failed to initialize. Continuing in Demo / Guest Mode.",
    };
  }
}

export async function authenticatePi(
  onIncomplete: (payment: PaymentDTO) => void,
): Promise<AuthResult | null> {
  const pi = detectPi();
  if (!pi || !isPiBrowser()) {
    return null;
  }
  return pi.authenticate(["username", "payments"], onIncomplete);
}

export async function verifyAccessTokenStub(accessToken: string): Promise<{ ok: boolean; note: string }> {
  try {
    const res = await fetch("/api/pi/me", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessToken }),
    });
    if (!res.ok) {
      return {
        ok: false,
        note: "Backend /me verification is not configured. Username is shown for presentation only.",
      };
    }
    return { ok: true, note: "Access token verified by backend /me." };
  } catch {
    return {
      ok: false,
      note: "No live backend. Demo mode keeps identity local and never stores camera or GPS.",
    };
  }
}
