import { createHmac, timingSafeEqual } from "node:crypto";

// Sessão do login de demonstração: id do usuário e validade, assinados.
export const SESSION_COOKIE = "fidelidade_demo";
export const SESSION_SECONDS = 12 * 60 * 60;

const sign = (body: string, secret: string) =>
  createHmac("sha256", secret).update(body).digest("base64url");

export function createSession(userId: string, secret: string, now = Date.now()): string {
  const body = `${userId}.${now + SESSION_SECONDS * 1000}`;
  return `${body}.${sign(body, secret)}`;
}

export function readSession(
  cookie: string | undefined,
  secret: string,
  now = Date.now(),
): string | null {
  const [userId, expires, signature] = cookie?.split(".") ?? [];
  if (!userId || !expires || !signature) return null;
  const expected = Buffer.from(sign(`${userId}.${expires}`, secret));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
  return Number(expires) > now ? userId : null;
}
