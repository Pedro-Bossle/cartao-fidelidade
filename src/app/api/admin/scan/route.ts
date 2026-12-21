import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { cardProgress } from "@/lib/cards/progress";
import { parseToken } from "@/lib/cards/tokens";
import { userDb } from "@/lib/db";
import { isSameOrigin, jsonError, readJson } from "@/lib/http";

const body = z.object({ code: z.string().min(1).max(200) });

/** Resolve o QR lido (ou o código digitado) e devolve o cartão, se for de uma loja do usuário. */
export async function POST(request: Request) {
  if (!(await isSameOrigin())) return jsonError(403, "forbidden", "Origem não permitida.");
  const session = await getSession();
  if (!session) return jsonError(401, "unauthorized", "Entre de novo no painel.");
  const parsed = body.safeParse(await readJson(request));
  const token = parsed.success ? parseToken(parsed.data.code) : null;
  if (!token) return jsonError(400, "invalid_code", "Este código não é de um cartão fidelidade.");

  const db = await userDb(session.userId);
  const [card] = await db.select("loyalty_cards", {
    columns: ["id", "tenant_id", "customer_id", "points", "rewards_redeemed"],
    where: { public_token: token },
    limit: 1,
  });
  // cartão de outra loja some no RLS e cai aqui também
  if (!card) return jsonError(404, "card_not_found", "Cartão não encontrado nesta loja.");
  const [[customer], [store]] = await Promise.all([
    db.select("customers", { columns: ["name"], where: { id: card.customer_id }, limit: 1 }),
    db.select("tenants", {
      columns: ["name", "points_goal", "reward_name", "points_per_purchase"],
      where: { id: card.tenant_id },
      limit: 1,
    }),
  ]);
  return NextResponse.json({
    id: card.id,
    customerName: customer.name,
    points: card.points,
    rewardsRedeemed: card.rewards_redeemed,
    storeName: store.name,
    rewardName: store.reward_name,
    pointsPerPurchase: store.points_per_purchase,
    ...cardProgress(card.points, store.points_goal),
  });
}
