import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { localDb, openLocalDatabase } from "@/lib/db/local";
import { seedDemo } from "@/lib/db/seed";
import type { Db } from "@/lib/db/types";
import { newAppleAuthToken, newPublicToken } from "@/lib/cards/tokens";

let pg: PGlite;
let service: Db;
let cafe: Db;
let barber: Db;
let admin: Db;
const tenant: Record<string, string> = {};
let phone = 100;

const userId = async (email: string) =>
  (await pg.query<{ id: string }>("select id from auth.users where email = $1", [email])).rows[0].id;

/** Cartão novo, com os pontos dados, sem histórico recente. */
async function newCard(slug: string, points = 0) {
  const token = newPublicToken();
  await service.call("register_customer", {
    p_tenant: tenant[slug],
    p_name: "Teste",
    p_whatsapp: `5554988${String(++phone).padStart(6, "0")}`,
    p_public_token: token,
    p_apple_auth_token: newAppleAuthToken(),
  });
  const { rows } = await pg.query<{ id: string }>(
    "update public.loyalty_cards set points = $1 where public_token = $2 returning id",
    [points, token],
  );
  return rows[0].id;
}
const pointsOf = async (id: string) =>
  (await service.select("loyalty_cards", { columns: ["points"], where: { id }, limit: 1 }))[0].points;

beforeAll(async () => {
  pg = await openLocalDatabase();
  await seedDemo(pg);
  service = localDb(pg, { role: "service_role" });
  const as = async (email: string) =>
    localDb(pg, { role: "authenticated", userId: await userId(email) });
  cafe = await as("cafe@demo.com");
  barber = await as("barbearia@demo.com");
  admin = await as("admin@demo.com");
  for (const t of await service.select("tenants", { columns: ["id", "slug"], limit: 10 })) {
    tenant[t.slug] = t.id;
  }
});

describe("regras de pontos", () => {
  it("soma os pontos por compra e registra quem pontuou", async () => {
    const id = await newCard("cafe-vindima", 4);
    expect(await cafe.call("earn_points", { p_card: id })).toEqual({
      points: 5, points_goal: 10, amount: 1,
    });
    const [tx] = await service.select("point_transactions", {
      columns: ["type", "amount", "points_after", "created_by"], where: { card_id: id }, limit: 5,
    });
    expect(tx).toEqual({
      type: "earn", amount: 1, points_after: 5, created_by: await userId("cafe@demo.com"),
    });
  });

  it("bloqueia a segunda pontuação dentro de 60 s e informa quanto falta", async () => {
    const id = await newCard("cafe-vindima");
    await cafe.call("earn_points", { p_card: id });
    const error = await cafe.call("earn_points", { p_card: id }).catch((e) => e);
    expect(error.code).toBe("earn_cooldown");
    expect(Number(error.detail)).toBeGreaterThan(50);
    expect(Number(error.detail)).toBeLessThanOrEqual(60);
    expect(await pointsOf(id)).toBe(1);
  });

  it("dois toques ao mesmo tempo contam uma vez só", async () => {
    const id = await newCard("cafe-vindima");
    const results = await Promise.allSettled([
      cafe.call("earn_points", { p_card: id }),
      cafe.call("earn_points", { p_card: id }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await pointsOf(id)).toBe(1);
  });

  it("libera de novo depois da janela", async () => {
    const id = await newCard("cafe-vindima");
    await cafe.call("earn_points", { p_card: id });
    await pg.query(
      "update public.point_transactions set created_at = now() - interval '61 seconds' where card_id = $1",
      [id],
    );
    expect((await cafe.call("earn_points", { p_card: id }))?.points).toBe(2);
  });

  it.each([0, -5, 101])("recusa quantidade inválida (%i)", async (p_amount) => {
    const id = await newCard("cafe-vindima", 5);
    await expect(cafe.call("earn_points", { p_card: id, p_amount })).rejects.toThrow("invalid_amount");
    expect(await pointsOf(id)).toBe(5);
  });

  it("não resgata antes da meta", async () => {
    const id = await newCard("cafe-vindima", 9);
    await expect(cafe.call("redeem_reward", { p_card: id })).rejects.toThrow("not_enough_points");
    expect(await pointsOf(id)).toBe(9);
  });

  it("resgate zera os pontos quando a loja escolhe zerar", async () => {
    const id = await newCard("cafe-vindima", 12);
    expect(await cafe.call("redeem_reward", { p_card: id })).toMatchObject({ points: 0, amount: -12 });
  });

  it("resgate subtrai a meta quando a loja escolhe subtrair", async () => {
    const id = await newCard("barbearia-dom-tesoura", 9);
    expect(await barber.call("redeem_reward", { p_card: id })).toMatchObject({ points: 1, amount: -8 });
  });

  it("não paga o mesmo prêmio duas vezes", async () => {
    const id = await newCard("cafe-vindima", 10);
    const results = await Promise.allSettled([
      cafe.call("redeem_reward", { p_card: id }),
      cafe.call("redeem_reward", { p_card: id }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });
});

describe("isolamento entre lojas", () => {
  const tables = ["customers", "loyalty_cards", "point_transactions", "tenant_locations"] as const;

  it.each(tables)("lojista não lê %s de outra loja", async (table) => {
    const other = tenant["barbearia-dom-tesoura"];
    expect(await service.count(table, { tenant_id: other })).toBeGreaterThan(0);
    expect(await cafe.count(table, { tenant_id: other })).toBe(0);
    // e sem filtro nenhum, só vêm linhas da própria loja
    const rows = await cafe.select(table, { columns: ["tenant_id"], limit: 1000 });
    expect(new Set(rows.map((r) => r.tenant_id))).toEqual(new Set([tenant["cafe-vindima"]]));
  });

  it("lojista não pontua nem resgata cartão de outra loja", async () => {
    const id = await newCard("barbearia-dom-tesoura", 8);
    await expect(cafe.call("earn_points", { p_card: id })).rejects.toThrow("card_not_found");
    await expect(cafe.call("redeem_reward", { p_card: id })).rejects.toThrow("card_not_found");
    expect(await pointsOf(id)).toBe(8);
  });

  it("super admin vê todas as lojas", async () => {
    expect(await admin.count("tenants")).toBe(3);
    expect(await cafe.count("tenants")).toBe(1);
  });

  /** Roda SQL puro com o papel dado, como alguém usando a chave pública do Supabase. */
  const raw = (role: string, uid: string, sql: string) =>
    pg.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
      await tx.exec(`set local role ${role}`);
      return tx.query(sql);
    });

  it("lojista não altera pontos direto na tabela nem lê o segredo da Apple", async () => {
    const uid = await userId("cafe@demo.com");
    for (const sql of [
      "update public.loyalty_cards set points = 99",
      "insert into public.point_transactions (tenant_id, card_id, type, amount, points_after) select tenant_id, id, 'earn', 1, 1 from public.loyalty_cards",
      "select apple_auth_token from public.loyalty_cards",
      "insert into public.super_admins values (auth.uid())",
      "update public.tenant_users set role = 'owner'",
      "select * from public.wallet_logs",
    ]) {
      await expect(raw("authenticated", uid, sql), sql).rejects.toThrow("permission denied");
    }
  });

  it("dono edita a própria loja, mas não a dos outros", async () => {
    const result = await raw(
      "authenticated", await userId("cafe@demo.com"),
      "update public.tenants set rules_text = 'novo texto' returning slug",
    );
    expect(result.rows).toEqual([{ slug: "cafe-vindima" }]);
  });

  it("visitante anônimo não acessa tabelas nem funções", async () => {
    for (const sql of [
      "select * from public.tenants",
      "select * from public.customers",
      "select public.earn_points(gen_random_uuid())",
      "select public.hit_rate_limit('x', 1, 1)",
    ]) {
      await expect(raw("anon", "", sql), sql).rejects.toThrow("permission denied");
    }
  });
});

describe("cadastro", () => {
  it("mesmo WhatsApp na mesma loja recupera o cartão; em outra loja cria um novo", async () => {
    const register = (slug: string) =>
      service.call("register_customer", {
        p_tenant: tenant[slug], p_name: "Repetido", p_whatsapp: "5554977776666",
        p_public_token: newPublicToken(), p_apple_auth_token: newAppleAuthToken(),
      });
    const first = await register("cafe-vindima");
    const again = await register("cafe-vindima");
    const other = await register("focinho-gelado");
    expect(first?.created).toBe(true);
    expect(again).toEqual({ public_token: first!.public_token, created: false });
    expect(other?.created).toBe(true);
  });

  it("limita a 10 locais por loja", async () => {
    const add = () =>
      pg.query(
        "insert into public.tenant_locations (tenant_id, label, latitude, longitude) values ($1, 'x', 0, 0)",
        [tenant["focinho-gelado"]],
      );
    for (let i = 0; i < 9; i++) await add();
    await expect(add()).rejects.toThrow("location_limit");
  });

  it("conta tentativas por janela", async () => {
    const hit = () => service.call("hit_rate_limit", { p_key: "t", p_max: 2, p_window_seconds: 60 });
    expect([await hit(), await hit(), await hit()]).toEqual([true, true, false]);
  });
});

it("o histórico do seed fecha com os pontos de cada cartão", async () => {
  const fresh = await openLocalDatabase();
  await seedDemo(fresh);
  const { rows } = await fresh.query(`
    select c.id from public.loyalty_cards c
    left join public.point_transactions t on t.card_id = c.id
    group by c.id having coalesce(sum(t.amount), 0) <> c.points`);
  expect(rows).toEqual([]);
});
