import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseConfig } from "../env";

/** Cliente com a sessão do usuário (cookie): toda consulta passa pelo RLS. */
export async function sessionClient() {
  const config = supabaseConfig();
  if (!config) throw new Error("Supabase não configurado");
  const jar = await cookies();
  return createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) jar.set(name, value, options);
        } catch {
          // Páginas não podem gravar cookie; o proxy.ts já renova a sessão.
        }
      },
    },
  });
}
