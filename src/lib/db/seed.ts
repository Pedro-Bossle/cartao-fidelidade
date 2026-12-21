import type { PGlite } from "@electric-sql/pglite";
import { hashPassword } from "../auth/password";
import { DEMO_PASSWORD, DEMO_USERS } from "../auth/demo";
import { newAppleAuthToken, newPublicToken } from "../cards/tokens";

// Lojas, clientes e telefones fictícios para demonstração.
const STORES = [
  {
    slug: "cafe-vindima",
    name: "Café Vindima",
    colors: ["#5b1a2b", "#fff3e6", "#f2a65a"],
    icon: "coffee",
    goal: 10,
    reward: "1 café grátis",
    reset: true,
    rules: "A cada compra você ganha 1 ponto. Complete 10 pontos e ganhe 1 café grátis.",
    location: ["Loja Centro", "Centro, Caxias do Sul/RS", -29.1681, -51.1794],
    near: "Você está perto do Café Vindima! Que tal um café para somar mais um ponto?",
    customers: [
      ["Maria Zanella", 8, 1], ["João Pedro Rech", 3, 0], ["Letícia Boff", 10, 2],
      ["Carlos Menegat", 5, 0], ["Ana Paula Susin", 1, 0], ["Rafael Tonet", 7, 1],
    ],
  },
  {
    slug: "barbearia-dom-tesoura",
    name: "Barbearia Dom Tesoura",
    colors: ["#17324d", "#ffffff", "#9cc9e8"],
    icon: "scissors",
    goal: 8,
    reward: "1 corte grátis",
    reset: false,
    rules: "Cada serviço vale 1 ponto. Com 8 pontos, o próximo corte é por nossa conta.",
    location: ["Loja São Pelegrino", "São Pelegrino, Caxias do Sul/RS", -29.1657, -51.1893],
    near: "Você está perto da Dom Tesoura! Bora dar um trato no visual?",
    customers: [
      ["Bruno Dalla Rosa", 6, 0], ["Diego Camassola", 9, 1], ["Felipe Andreazza", 2, 0],
      ["Gustavo Pante", 4, 1],
    ],
  },
  {
    slug: "focinho-gelado",
    name: "Pet Shop Focinho Gelado",
    colors: ["#ffc93c", "#2b2140", "#5b3a9b"],
    icon: "paw",
    goal: 6,
    reward: "1 banho grátis",
    reset: true,
    rules: "Cada banho ou tosa vale 1 ponto. Com 6 pontos, o próximo banho é grátis.",
    location: ["Loja Exposição", "Exposição, Caxias do Sul/RS", -29.1622, -51.1689],
    near: "Você está perto do Focinho Gelado! Seu pet está pedindo um banho.",
    customers: [
      ["Camila Fontana", 5, 0], ["Eduarda Bertin", 6, 1], ["Henrique Lazzari", 2, 0],
      ["Isabela Corso", 3, 2], ["Marcos Perini", 0, 1],
    ],
  },
] as const;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Traz o horário para trás até cair no expediente (9h às 18h59 em Brasília). */
function openingHours(ms: number): number {
  const hour = new Date(ms - 3 * HOUR).getUTCHours();
  if (hour < 9) return ms - (hour + 6) * HOUR;
  if (hour > 18) return ms - (hour - 18) * HOUR;
  return ms;
}

/** Preenche o banco local na primeira vez. Não faz nada se já houver lojas. */
export async function seedDemo(pg: PGlite, now = Date.now()): Promise<void> {
  await pg.transaction(async (tx) => {
    const id = async (sql: string, params: unknown[]) =>
      (await tx.query<{ id: string }>(`${sql} returning id`, params)).rows[0].id;

    if ((await tx.query("select 1 from public.tenants limit 1")).rows.length) return;

    const hash = hashPassword(DEMO_PASSWORD);
    const users = new Map<string, string>();
    for (const user of DEMO_USERS) {
      const userId = await id("insert into auth.users (email, password_hash) values ($1, $2)", [
        user.email,
        hash,
      ]);
      if (user.slug) users.set(user.slug, userId);
      else await tx.query("insert into public.super_admins values ($1)", [userId]);
    }

    let phone = 0;
    for (const s of STORES) {
      const tenant = await id(
        `insert into public.tenants (slug, name, bg_color, fg_color, label_color, stamp_icon,
           points_goal, reward_name, reset_on_redeem, rules_text, google_class_suffix,
           proximity_radius_m, created_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,100,$12)`,
        [s.slug, s.name, ...s.colors, s.icon, s.goal, s.reward, s.reset, s.rules,
          `loja_${s.slug.replaceAll("-", "_")}`, new Date(now - 90 * DAY).toISOString()],
      );
      await tx.query(
        `insert into public.tenant_locations
           (tenant_id, label, address, latitude, longitude, relevant_text)
         values ($1,$2,$3,$4,$5,$6)`,
        [tenant, ...s.location, s.near],
      );
      const owner = users.get(s.slug)!;
      await tx.query("insert into public.tenant_users values ($1, $2, 'owner')", [tenant, owner]);

      for (const [index, [name, points, redeemed]] of s.customers.entries()) {
        // Monta o histórico completo: prêmios já resgatados e os pontos atuais.
        const steps: ["earn" | "redeem", number, number][] = [];
        let balance = 0;
        const earn = () => steps.push(["earn", 1, ++balance]);
        for (let r = 0; r < redeemed; r++) {
          while (balance < s.goal) earn();
          balance -= s.goal;
          steps.push(["redeem", -s.goal, balance]);
        }
        while (balance < points) earn();

        // A última visita foi há algumas horas; as outras se espalham para trás.
        const last = now - (index * 7 + 3) * HOUR;
        const gap = Math.min(3.3 * DAY, (80 * DAY) / Math.max(steps.length, 1));
        const at = (i: number) => new Date(openingHours(last - (steps.length - 1 - i) * gap)).toISOString();
        const createdAt = new Date(Date.parse(at(0)) - 60_000).toISOString();

        const customer = await id(
          `insert into public.customers (tenant_id, name, whatsapp, created_at)
           values ($1,$2,$3,$4)`,
          [tenant, name, `55549000000${String(++phone).padStart(2, "0")}`, createdAt],
        );
        const card = await id(
          `insert into public.loyalty_cards (tenant_id, customer_id, public_token,
             apple_auth_token, points, total_earned, rewards_redeemed, updated_at, created_at)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [tenant, customer, newPublicToken(), newAppleAuthToken(), points,
            steps.filter(([type]) => type === "earn").length, redeemed,
            steps.length ? at(steps.length - 1) : createdAt, createdAt],
        );
        for (const [i, [type, amount, after]] of steps.entries()) {
          await tx.query(
            `insert into public.point_transactions
               (tenant_id, card_id, type, amount, points_after, created_by, created_at)
             values ($1,$2,$3,$4,$5,$6,$7)`,
            [tenant, card, type, amount, after, owner, at(i)],
          );
        }
      }
    }
  });
}
