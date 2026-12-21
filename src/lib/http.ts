import "server-only";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { serviceDb } from "./db";

export const jsonError = (status: number, code: string, message: string, extra?: object) =>
  NextResponse.json({ error: code, message, ...extra }, { status });

/** Bloqueia envio disparado por outro site com o cookie do lojista. */
export async function isSameOrigin(): Promise<boolean> {
  const h = await headers();
  const origin = h.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === (h.get("x-forwarded-host") ?? h.get("host"));
  } catch {
    return false;
  }
}

/** Lê JSON com teto de tamanho; devolve undefined se não der para ler. */
export async function readJson(request: Request, maxBytes = 4096): Promise<unknown> {
  const text = await request.text().catch(() => "");
  if (!text || text.length > maxBytes) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** true enquanto o IP estiver dentro do limite. Na Vercel, o cabeçalho vem da borda. */
export async function withinLimit(action: string, max: number, seconds: number, extra = "") {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const db = await serviceDb();
  return (
    (await db.call("hit_rate_limit", {
      p_key: `${action}:${ip}:${extra}`.slice(0, 200),
      p_max: max,
      p_window_seconds: seconds,
    })) === true
  );
}
