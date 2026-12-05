import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const receiptKey = "second-look/confirmation-receipt";
const localSecret = randomBytes(32);

export function confirmationReceipts(secret = process.env.SL_CONFIRMATION_SECRET, now = Date.now) {
  if (!secret && process.env.VERCEL) throw new Error("SL_CONFIRMATION_SECRET is required on Vercel.");
  const key = secret || localSecret;
  const sign = (payload) => createHmac("sha256", key).update(payload).digest("base64url");

  return {
    issue(facts, recordedArea) {
      const payload = Buffer.from(JSON.stringify({ facts, recordedArea, expires: now() + 15 * 60_000 })).toString("base64url");
      return `${payload}.${sign(payload)}`;
    },
    verify(receipt, acct) {
      if (typeof receipt !== "string" || receipt.length > 2048) return null;
      const [payload, signature, extra] = receipt.split(".");
      if (!payload || !signature || extra !== undefined) return null;
      const expected = Buffer.from(sign(payload));
      const received = Buffer.from(signature);
      if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
      try {
        const decoded = JSON.parse(Buffer.from(payload, "base64url"));
        if (decoded.facts.acct === acct && decoded.expires >= now()) return decoded;
      } catch {
        return null;
      }
      return null;
    },
  };
}
