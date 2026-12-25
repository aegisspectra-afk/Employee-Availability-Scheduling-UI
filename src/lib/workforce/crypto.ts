import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const PEPPER = process.env.G1_ID_PEPPER ?? "g1-dev-pepper-not-for-production";
const SESSION_SECRET = process.env.G1_SESSION_SECRET ?? "g1-dev-session-not-for-production";

export function hmacNationalId(organizationCode: string, nationalId: string): string {
  return createHmac("sha256", PEPPER).update(`${organizationCode}:${nationalId}`).digest("hex");
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const next = scryptSync(password, salt, 32);
  const prev = Buffer.from(hash, "hex");
  return prev.length === next.length && timingSafeEqual(prev, next);
}

export function signSession(payload: string): string {
  const sig = createHmac("sha256", SESSION_SECRET).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function readSignedSession(token: string | undefined): string | null {
  if (!token) return null;
  const idx = token.lastIndexOf(".");
  if (idx < 0) return null;
  const payload = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expected = createHmac("sha256", SESSION_SECRET).update(payload).digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return payload;
}

export function passwordPolicyError(password: string): string | null {
  if (password.length < 12) return "הסיסמה חייבת להכיל לפחות 12 תווים.";
  if (password.length > 128) return "הסיסמה ארוכה מדי.";
  return null;
}
