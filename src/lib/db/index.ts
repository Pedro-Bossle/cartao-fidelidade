import "server-only";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "../env";
import type { Db } from "./types";

// Guardado no globalThis para sobreviver ao recarregamento do `next dev`.
const store = globalThis as unknown as { __localPg?: Promise<PGlite> };

export function usingLocalDatabase(): boolean {
  return supabaseConfig() === null;
}

export function localPg(): Promise<PGlite> {
  store.__localPg ??= (async () => {
    const { openLocalDatabase } = await import("./local");
    const { seedDemo } = await import("./seed");
    // Na Vercel o disco é somente leitura: o Sandbox vive na memória da instância.
    const pg = await openLocalDatabase(
      process.env.VERCEL ? undefined : path.join(process.cwd(), ".data", "db"),
    );
    await seedDemo(pg);
    return pg;
  })().catch((e) => {
    store.__localPg = undefined;
    throw e;
  });
  return store.__localPg;
}

/**
 * Acesso total, sem RLS. Só para rotas públicas do cliente e integrações,
 * que filtram por token. No painel do lojista, use `userDb`.
 */
export async function serviceDb(): Promise<Db> {
  const config = supabaseConfig();
  if (config) {
    const { supabaseDb } = await import("./supabase");
    return supabaseDb(
      createClient(config.url, config.serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      }),
    );
  }
  const { localDb } = await import("./local");
  return localDb(await localPg(), { role: "service_role" });
}

/** Acesso como o usuário logado: o banco só devolve o que é das lojas dele. */
export async function userDb(userId: string): Promise<Db> {
  if (supabaseConfig()) {
    const { supabaseDb } = await import("./supabase");
    const { sessionClient } = await import("../auth/supabase");
    // o Supabase identifica o usuário pelo cookie de sessão
    return supabaseDb(await sessionClient());
  }
  const { localDb } = await import("./local");
  return localDb(await localPg(), { role: "authenticated", userId });
}
