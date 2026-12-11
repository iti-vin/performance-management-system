import { createHmac } from "node:crypto";

// Two keys that follow the password hash. Each has its own label, so one never shows a part of the other.
const keyed = (secret: string, label: string, value: string) =>
  createHmac("sha256", secret).update(`${label}:${value}`).digest("base64url");

/** The `pv` claim of a session. It changes with the password, so older sessions end. */
export const passwordVersionOf = (secret: string, passwordHash: string): string =>
  keyed(secret, "pv", passwordHash).slice(0, 22);

/**
 * The key that signs one reset link. It changes with the password, so a link works one time,
 * and with the login email, so a link in an old mailbox stops working.
 */
export const resetKeyOf = (secret: string, passwordHash: string, email: string): string =>
  keyed(secret, "reset", JSON.stringify([passwordHash, email]));
