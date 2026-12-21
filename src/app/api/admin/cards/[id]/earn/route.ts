import { z } from "zod";
import { changePoints } from "@/lib/cards/actions";
import { jsonError, readJson } from "@/lib/http";

const body = z.object({ amount: z.number().int().min(1).max(100).optional() });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const parsed = body.safeParse((await readJson(request)) ?? {});
  if (!parsed.success) {
    return jsonError(400, "invalid_amount", "A quantidade precisa estar entre 1 e 100.");
  }
  return changePoints((await params).id, (db, id) =>
    db.call("earn_points", { p_card: id, p_amount: parsed.data.amount }),
  );
}
