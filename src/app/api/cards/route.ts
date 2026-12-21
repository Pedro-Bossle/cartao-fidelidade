import { NextResponse } from "next/server";
import { z } from "zod";
import { findPublicCard, findStore } from "@/lib/cards/public";
import { newAppleAuthToken, newPublicToken } from "@/lib/cards/tokens";
import { normalizeWhatsapp } from "@/lib/cards/whatsapp";
import { serviceDb } from "@/lib/db";
import { jsonError, readJson, withinLimit } from "@/lib/http";

const body = z.object({
  slug: z.string().min(1).max(60),
  name: z.string().trim().min(2).max(80),
  whatsapp: z.string().max(30),
});

/** Cadastro do cliente no balcão. Devolve o cartão novo ou o que ele já tinha na loja. */
export async function POST(request: Request) {
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return jsonError(400, "invalid_data", "Preencha seu nome e seu WhatsApp.");
  const whatsapp = normalizeWhatsapp(parsed.data.whatsapp);
  if (!whatsapp) {
    return jsonError(400, "invalid_whatsapp", "Confira o WhatsApp: DDD e 9 dígitos, como (54) 99999-0000.");
  }
  // folgado porque os clientes podem estar todos no Wi-Fi da loja
  if (!(await withinLimit("register", 30, 600))) {
    return jsonError(429, "rate_limited", "Muitos cadastros seguidos. Tente de novo em alguns minutos.");
  }
  const store = await findStore(parsed.data.slug);
  if (!store) return jsonError(404, "store_not_found", "Loja não encontrada.");

  const db = await serviceDb();
  const result = await db.call("register_customer", {
    p_tenant: store.id,
    p_name: parsed.data.name.replace(/\s+/g, " "),
    p_whatsapp: whatsapp,
    p_public_token: newPublicToken(),
    p_apple_auth_token: newAppleAuthToken(),
  });
  const card = result && (await findPublicCard(result.public_token));
  if (!card) throw new Error("Cadastro sem cartão");
  return NextResponse.json({ card, created: result.created }, { status: result.created ? 201 : 200 });
}
