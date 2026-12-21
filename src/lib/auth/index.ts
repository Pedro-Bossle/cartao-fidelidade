import "server-only";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import { cache } from "react";
import { localPg, userDb, usingLocalDatabase } from "../db";
import type { TenantUser } from "../db/types";
import { readEnv } from "../env";
import { createSession, readSession, SESSION_COOKIE, SESSION_SECONDS } from "./local-session";
import { hashPassword, verifyPassword } from "./password";
import { sessionClient } from "./supabase";

export type Session = {
  userId: string;
  isSuperAdmin: boolean;
  memberships: Pick<TenantUser, "tenant_id" | "role">[];
};

const store = globalThis as unknown as { __sessionSecret?: string };

function localSecret(): string {
  const configured = readEnv().CARD_TOKEN_SECRET;
  if (configured) {
    if (configured.length < 32) throw new Error("CARD_TOKEN_SECRET precisa de 32 caracteres ou mais");
    return configured;
  }
  store.__sessionSecret ??= (() => {
    const generated = randomBytes(32).toString("hex");
    if (process.env.VERCEL) return generated;
    const file = path.join(process.cwd(), ".data", "session-secret");
    if (existsSync(file)) return readFileSync(file, "utf8");
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, generated, { mode: 0o600 });
    return generated;
  })();
  return store.__sessionSecret;
}

/** Usuário logado e suas lojas, ou null. Sempre lido do cookie verificado. */
export const getSession = cache(async (): Promise<Session | null> => {
  let userId: string | null;
  if (usingLocalDatabase()) {
    userId = readSession((await cookies()).get(SESSION_COOKIE)?.value, localSecret());
  } else {
    // getUser confere o token com o Supabase; getSession só leria o cookie
    const { data } = await (await sessionClient()).auth.getUser();
    userId = data.user?.id ?? null;
  }
  if (!userId) return null;

  const db = await userDb(userId);
  const [memberships, admins] = await Promise.all([
    db.select("tenant_users", {
      columns: ["tenant_id", "role"],
      where: { user_id: userId },
      limit: 50,
    }),
    db.count("super_admins", { user_id: userId }),
  ]);
  return { userId, memberships, isSuperAdmin: admins > 0 };
});

// Comparada quando o e-mail não existe, para o tempo de resposta não revelar isso.
const DUMMY_HASH = hashPassword("inexistente");

export async function signIn(email: string, password: string): Promise<boolean> {
  if (!usingLocalDatabase()) {
    const { error } = await (await sessionClient()).auth.signInWithPassword({ email, password });
    return !error;
  }
  const { rows } = await (await localPg()).query<{ id: string; password_hash: string }>(
    "select id, password_hash from auth.users where email = $1",
    [email],
  );
  const valid = verifyPassword(password, rows[0]?.password_hash ?? DUMMY_HASH);
  if (!rows[0] || !valid) return false;
  (await cookies()).set(SESSION_COOKIE, createSession(rows[0].id, localSecret()), {
    httpOnly: true,
    sameSite: "lax",
    secure: readEnv().APP_URL?.startsWith("https://") ?? false,
    path: "/",
    maxAge: SESSION_SECONDS,
  });
  return true;
}

export async function signOut(): Promise<void> {
  if (usingLocalDatabase()) (await cookies()).delete(SESSION_COOKIE);
  else await (await sessionClient()).auth.signOut();
}
