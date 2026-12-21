import "server-only";
import { serviceDb } from "../db";
import type { Tenant } from "../db/types";
import { parseToken } from "./tokens";

// O que as páginas públicas podem ver. Nada de WhatsApp, ids ou segredos.
const STORE_COLUMNS = [
  "id", "slug", "name", "logo_url", "bg_color", "fg_color", "label_color", "stamp_icon",
  "points_goal", "reward_name", "rules_text",
] as const;
export type PublicStore = Omit<Pick<Tenant, (typeof STORE_COLUMNS)[number]>, "id">;
export type PublicCard = {
  store: PublicStore;
  token: string;
  customerName: string;
  points: number;
  rewardsRedeemed: number;
  updatedAt: string;
};

export async function findStore(slug: string) {
  const db = await serviceDb();
  const [store] = await db.select("tenants", { columns: STORE_COLUMNS, where: { slug }, limit: 1 });
  return store as (PublicStore & { id: string }) | undefined;
}

export function toPublicStore(store: PublicStore & { id?: string }): PublicStore {
  const { id: _id, ...rest } = store;
  void _id;
  return rest;
}

export async function findPublicCard(rawToken: string): Promise<PublicCard | null> {
  const token = parseToken(rawToken);
  if (!token) return null;
  const db = await serviceDb();
  const [card] = await db.select("loyalty_cards", {
    columns: ["tenant_id", "customer_id", "points", "rewards_redeemed", "updated_at"],
    where: { public_token: token },
    limit: 1,
  });
  if (!card) return null;
  const [[store], [customer]] = await Promise.all([
    db.select("tenants", { columns: STORE_COLUMNS, where: { id: card.tenant_id }, limit: 1 }),
    db.select("customers", { columns: ["name"], where: { id: card.customer_id }, limit: 1 }),
  ]);
  return {
    store: toPublicStore(store),
    token,
    // só o primeiro nome: quem abre o link não precisa do nome completo
    customerName: customer.name.split(" ")[0],
    points: card.points,
    rewardsRedeemed: card.rewards_redeemed,
    updatedAt: card.updated_at,
  };
}
