import type { CosmeticItem } from "../game/types";
import { detectPi, isPiBrowser } from "./sdk";

export interface PaymentOutcome {
  ok: boolean;
  demo: boolean;
  message: string;
}

async function postJson(path: string, body: unknown): Promise<boolean> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function purchaseCosmetic(item: CosmeticItem, demoMode = true): Promise<PaymentOutcome> {
  const pi = detectPi();
  if (!pi || demoMode || !isPiBrowser()) {
    return {
      ok: true,
      demo: true,
      message: `Demo checkout: ${item.name} unlocked locally. No Pi was charged. Live U2A needs Pi Browser, a public HTTPS deployment, the app wallet in Pi Developers, and server-only PI_NETWORK_API_KEY.`,
    };
  }

  return new Promise((resolve) => {
    pi.createPayment(
      {
        amount: item.amount,
        memo: `Signal District cosmetic: ${item.name}`,
        metadata: { itemId: item.id, kind: item.kind },
      },
      {
        onReadyForServerApproval: (paymentId) => {
          void postJson("/api/pi/approve", { paymentId }).then((ok) => {
            if (!ok) {
              console.info("Payment approval stub: no live PI server key configured", paymentId);
            }
          });
        },
        onReadyForServerCompletion: (paymentId, txid) => {
          void postJson("/api/pi/complete", { paymentId, txid }).then((ok) => {
            resolve({
              ok: true,
              demo: !ok,
              message: ok
                ? `${item.name} purchased with Pi.`
                : `Sandbox payment recorded for ${item.name}. Server completion needs a live backend key.`,
            });
          });
        },
        onCancel: () => {
          resolve({ ok: false, demo: false, message: "Payment cancelled." });
        },
        onError: (error) => {
          resolve({
            ok: true,
            demo: true,
            message: `Pi payment flow unavailable (${error.message}). Demo unlock granted for review.`,
          });
        },
      },
    );
  });
}
