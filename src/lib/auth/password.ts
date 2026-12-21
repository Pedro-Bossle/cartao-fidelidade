import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

// Usado só no login de demonstração. Em produção, quem guarda senha é o Supabase Auth.
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${scryptSync(password, salt, 32).toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  const expected = Buffer.from(hash, "hex");
  return timingSafeEqual(scryptSync(password, Buffer.from(salt, "hex"), 32), expected);
}
