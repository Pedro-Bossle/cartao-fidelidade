import type { SupabaseClient } from "@supabase/supabase-js";
import { DbRuleError, type Db, type Filter } from "./types";

/** O mesmo contrato do banco local, falando com o Supabase. */
export function supabaseDb(client: SupabaseClient): Db {
  // Os tipos do construtor de consultas mudam a cada passo; o contrato público é o de Db.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function filter<T>(query: any, where?: Filter<T>) {
    for (const [column, v] of Object.entries(where ?? {})) {
      if (v === undefined) continue;
      if (v === null) query = query.is(column, null);
      else if (typeof v === "object") {
        const op = v as { in?: unknown[]; gte?: unknown };
        query = op.in ? query.in(column, op.in) : query.gte(column, op.gte);
      } else query = query.eq(column, v);
    }
    return query;
  }

  function check(error: { code?: string; message: string; details?: string | null } | null) {
    if (!error) return;
    if (error.code === "P0001") throw new DbRuleError(error.message, error.details ?? undefined);
    throw new Error(`Supabase: ${error.message}`);
  }

  return {
    async select(table, { columns, where, orderBy, limit }) {
      let query = filter(client.from(table).select(columns.join(",")), where);
      if (orderBy) query = query.order(orderBy.column, { ascending: orderBy.ascending ?? true });
      const { data, error } = await query.limit(limit);
      check(error);
      return data;
    },
    async count(table, where) {
      // a coluna é explícita porque nem todas são legíveis pelo lojista
      const column = table === "tenant_users" || table === "super_admins" ? "user_id" : "id";
      const { count, error } = await filter(
        client.from(table).select(column, { count: "exact", head: true }),
        where,
      );
      check(error);
      return count ?? 0;
    },
    async call(fn, args) {
      const { data, error } = await client.rpc(fn, args);
      check(error);
      return Array.isArray(data) ? data[0] : data;
    },
  };
}
