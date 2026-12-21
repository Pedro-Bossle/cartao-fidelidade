import { NextResponse } from "next/server";
import { findPublicCard } from "@/lib/cards/public";
import { jsonError } from "@/lib/http";

/** Estado atual do cartão. O cartão web consulta esta rota para se atualizar sozinho. */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const card = await findPublicCard((await params).token);
  if (!card) return jsonError(404, "card_not_found", "Cartão não encontrado.");
  return NextResponse.json(card, { headers: { "Cache-Control": "no-store" } });
}
