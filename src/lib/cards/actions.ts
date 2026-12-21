import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "../auth";
import { userDb } from "../db";
import { DbRuleError, type Db, type PointsResult } from "../db/types";
import { isSameOrigin, jsonError } from "../http";
import { cardProgress } from "./progress";

/**
 * Caminho único para mudar pontos pelo painel: confere origem e sessão, e executa
 * como o usuário logado. Quem garante que o cartão é da loja dele é o banco.
 */
export async function changePoints(
  rawId: string,
  change: (db: Db, cardId: string) => Promise<PointsResult | undefined>,
) {
  if (!(await isSameOrigin())) return jsonError(403, "forbidden", "Origem não permitida.");
  const session = await getSession();
  if (!session) return jsonError(401, "unauthorized", "Entre de novo no painel.");
  const id = z.uuid().safeParse(rawId);
  if (!id.success) return jsonError(404, "card_not_found", "Cartão não encontrado.");

  try {
    const result = await change(await userDb(session.userId), id.data);
    if (!result) throw new Error("Função de pontos sem retorno");
    return NextResponse.json({
      points: result.points,
      amount: result.amount,
      ...cardProgress(result.points, result.points_goal),
    });
  } catch (e) {
    if (!(e instanceof DbRuleError)) throw e;
    const detail = Number(e.detail);
    switch (e.code) {
      case "card_not_found":
        return jsonError(404, e.code, "Cartão não encontrado nesta loja.");
      case "earn_cooldown":
        return jsonError(409, e.code, `Este cartão acabou de pontuar. Espere ${detail} s para pontuar de novo.`, {
          retryAfter: detail,
        });
      case "not_enough_points":
        return jsonError(409, e.code, `Ainda ${detail === 1 ? "falta 1 ponto" : `faltam ${detail} pontos`} para o prêmio.`);
      case "invalid_amount":
        return jsonError(400, e.code, "A quantidade precisa estar entre 1 e 100.");
      default:
        throw e;
    }
  }
}
