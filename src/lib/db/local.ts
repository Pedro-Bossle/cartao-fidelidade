import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite, types, type Transaction } from "@electric-sql/pglite";
import { DbRuleError, type Db, type Filter } from "./types";

// Banco local do modo Sandbox: Postgres embutido, sem instalar nada. Aplica as
// mesmas migrations do Supabase, inclusive a segurança por linha (RLS).

const MIGRATIONS = path.join(process.cwd(), "supabase", "migrations");
const SHIM = path.join(process.cwd(), "src", "lib", "db", "local-shim.sql");

/** Sem diretório, o banco fica só em memória. */
export async function openLocalDatabase(dir?: string): Promise<PGlite> {
  if (dir) mkdirSync(path.dirname(dir), { recursive: true });
  const pg = await PGlite.create({
    dataDir: dir,
    // datas como texto ISO, igual ao que o Supabase devolve
    parsers: { [types.TIMESTAMPTZ]: (v: string) => new Date(v).toISOString() },
  });
  await pg.exec("create table if not exists public._local_migrations (name text primary key)");
  const applied = new Set(
    (await pg.query<{ name: string }>("select name from public._local_migrations")).rows.map(
      (r) => r.name,
    ),
  );
  const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort();
  const pending: [string, string][] = [
    ["shim", SHIM] as [string, string],
    ...files.map((f): [string, string] => [f, path.join(MIGRATIONS, f)]),
  ].filter(([name]) => !applied.has(name));

  for (const [name, file] of pending) {
    await pg.transaction(async (tx) => {
      await tx.exec(readFileSync(file, "utf8"));
      await tx.query("insert into public._local_migrations values ($1)", [name]);
    });
  }
  return pg;
}

type Actor = { role: "service_role" } | { role: "authenticated"; userId: string };

/** Nomes de tabela e coluna vêm do código, nunca do usuário; ainda assim, só passa identificador simples. */
function ident(name: string): string {
  if (!/^[a-z_]+$/.test(name)) throw new Error(`Identificador inválido: ${name}`);
  return `"${name}"`;
}

function whereSql<T>(where: Filter<T> | undefined, params: unknown[]): string {
  const parts = Object.entries(where ?? {})
    .filter(([, v]) => v !== undefined)
    .map(([column, v]) => {
      if (v === null) return `${ident(column)} is null`;
      if (typeof v === "object") {
        const op = v as { in?: unknown[]; gte?: unknown };
        if (op.in) {
          params.push(op.in);
          return `${ident(column)} = any($${params.length})`;
        }
        params.push(op.gte);
        return `${ident(column)} >= $${params.length}`;
      }
      params.push(v);
      return `${ident(column)} = $${params.length}`;
    });
  return parts.length ? ` where ${parts.join(" and ")}` : "";
}

/** Acesso com o papel dado: o banco aplica RLS como o Supabase faria. */
export function localDb(pg: PGlite, actor: Actor): Db {
  async function run<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> {
    try {
      return await pg.transaction(async (tx) => {
        await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [
          actor.role === "authenticated" ? actor.userId : "",
        ]);
        await tx.exec(`set local role ${actor.role}`);
        return fn(tx);
      });
    } catch (e) {
      const err = e as { code?: string; message: string; detail?: string };
      if (err.code === "P0001") throw new DbRuleError(err.message, err.detail);
      throw e;
    }
  }

  return {
    select: (table, { columns, where, orderBy, limit }) =>
      run(async (tx) => {
        const params: unknown[] = [];
        let sql = `select ${columns.map(ident).join(", ")} from public.${ident(table)}`;
        sql += whereSql(where, params);
        if (orderBy) {
          sql += ` order by ${ident(orderBy.column)} ${orderBy.ascending === false ? "desc" : "asc"}`;
        }
        params.push(limit);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return (await tx.query<any>(`${sql} limit $${params.length}`, params)).rows;
      }),
    count: (table, where) =>
      run(async (tx) => {
        const params: unknown[] = [];
        const sql = `select count(*)::int as n from public.${ident(table)}${whereSql(where, params)}`;
        return (await tx.query<{ n: number }>(sql, params)).rows[0].n;
      }),
    call: (fn, args) =>
      run(async (tx) => {
        const entries = Object.entries(args).filter(([, v]) => v !== undefined);
        const list = entries.map(([k], i) => `${ident(k)} => $${i + 1}`).join(", ");
        const { rows } = await tx.query<Record<string, unknown>>(
          `select * from public.${ident(fn)}(${list})`,
          entries.map(([, v]) => v),
        );
        const row = rows[0];
        // função escalar: o Postgres nomeia a única coluna com o nome da função
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return (row && fn in row ? row[fn] : row) as any;
      }),
  };
}
