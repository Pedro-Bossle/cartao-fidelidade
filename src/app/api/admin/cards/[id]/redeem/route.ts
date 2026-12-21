import { changePoints } from "@/lib/cards/actions";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return changePoints((await params).id, (db, id) => db.call("redeem_reward", { p_card: id }));
}
