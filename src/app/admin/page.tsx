import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { TechFooter, Wordmark } from "@/components/dev-bossle";
import { getSession } from "@/lib/auth";
import { cardProgress } from "@/lib/cards/progress";
import { userDb } from "@/lib/db";
import type { Db, Tenant } from "@/lib/db/types";
import { logout } from "./actions";

export const metadata: Metadata = { title: "Painel" };

const dateTime = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo",
});

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ loja?: string }> }) {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  const db = await userDb(session.userId);
  // o banco já devolve só as lojas que este usuário pode ver
  const stores = await db.select("tenants", {
    columns: ["id", "slug", "name", "points_goal", "reward_name", "bg_color"],
    orderBy: { column: "name" },
    limit: 200,
  });
  const { loja } = await searchParams;
  const store = loja ? stores.find((s) => s.slug === loja) : stores.length === 1 ? stores[0] : undefined;
  if (loja && !store) notFound();

  return (
    <div className="min-h-dvh bg-[#f3f6f5] text-ink">
      <header className="bg-night text-white [--focus:var(--color-mint)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
          <Wordmark className="text-lg" />
          <form action={logout}>
            <button className="min-h-11 font-semibold underline underline-offset-4">Sair</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-8">
        {store ? (
          <StoreOverview db={db} store={store} back={stores.length > 1} />
        ) : (
          <>
            <h1 className="text-3xl font-extrabold tracking-tight">Lojas</h1>
            {stores.length === 0 && <p className="mt-4">Sua conta ainda não está ligada a uma loja. Fale com a Dev Bossle.</p>}
            <ul className="mt-6 grid gap-3">
              {stores.map((s) => (
                <li key={s.id}>
                  <Link href={`/admin?loja=${s.slug}`} className="flex min-h-16 items-center gap-4 rounded-xl bg-white px-5 py-3">
                    <span className="size-5 rounded-full" style={{ background: s.bg_color }} />
                    <span className="flex-1 font-bold">{s.name}</span>
                    <span className="text-ink-soft">{s.points_goal} pontos</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
      <TechFooter className="pb-8" />
    </div>
  );
}

type StoreRow = Pick<Tenant, "id" | "slug" | "name" | "points_goal" | "reward_name">;

async function StoreOverview({ db, store, back }: { db: Db; store: StoreRow; back: boolean }) {
  const where = { tenant_id: store.id };
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const [customers, ready, visits, cards, history] = await Promise.all([
    db.count("customers", where),
    db.count("loyalty_cards", { ...where, points: { gte: store.points_goal } }),
    db.count("point_transactions", { ...where, type: "earn", created_at: { gte: `${today}T00:00:00-03:00` } }),
    db.select("loyalty_cards", {
      columns: ["id", "customer_id", "points"], where, orderBy: { column: "updated_at", ascending: false }, limit: 8,
    }),
    db.select("point_transactions", {
      columns: ["id", "card_id", "type", "amount", "created_at"], where, orderBy: { column: "created_at", ascending: false }, limit: 8,
    }),
  ]);
  const historyCards = await db.select("loyalty_cards", {
    columns: ["id", "customer_id"], where: { ...where, id: { in: history.map((h) => h.card_id) } }, limit: 8,
  });
  const customerIds = [...new Set([...cards, ...historyCards].map((c) => c.customer_id))];
  const names = new Map(
    (await db.select("customers", { columns: ["id", "name"], where: { ...where, id: { in: customerIds } }, limit: 16 }))
      .map((c) => [c.id, c.name]),
  );
  const nameByCard = new Map([...cards, ...historyCards].map((c) => [c.id, names.get(c.customer_id)]));

  return (
    <>
      {back && <Link href="/admin" className="font-semibold text-emerald underline underline-offset-4">Todas as lojas</Link>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">{store.name}</h1>
        <Link href={`/c/${store.slug}`} className="font-semibold text-emerald underline underline-offset-4">
          Abrir página do cliente
        </Link>
      </div>

      <dl className="mt-6 grid grid-cols-3 divide-x divide-[#dfe5e2] rounded-xl bg-white py-5">
        {[["Clientes", customers], ["Pontuações hoje", visits], ["Com prêmio disponível", ready]].map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse justify-end px-3 sm:px-6">
            <dt className="text-sm leading-snug text-ink-soft">{label}</dt>
            <dd className="text-3xl font-extrabold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <section>
          <h2 className="text-xl font-bold">Clientes recentes</h2>
          <ul className="mt-3 divide-y divide-[#dfe5e2] rounded-xl bg-white px-5">
            {cards.map((c) => {
              const p = cardProgress(c.points, store.points_goal);
              return (
                <li key={c.id} className="flex items-center justify-between gap-4 py-3">
                  <span>
                    <span className="block font-semibold">{nameByCard.get(c.id)}</span>
                    <span className={`block text-sm ${p.rewardReady ? "font-semibold text-emerald" : "text-ink-soft"}`}>
                      {p.rewardReady ? `Pode resgatar ${store.reward_name}` : `${p.remainingLabel} ${p.remainingText}`}
                    </span>
                  </span>
                  <span className="text-lg font-bold tabular-nums">{p.balance}</span>
                </li>
              );
            })}
            {cards.length === 0 && <li className="py-5">Nenhum cliente ainda. O primeiro aparece quando alguém ler o QR do balcão.</li>}
          </ul>
        </section>
        <section>
          <h2 className="text-xl font-bold">Últimos lançamentos</h2>
          <ul className="mt-3 divide-y divide-[#dfe5e2] rounded-xl bg-white px-5">
            {history.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-4 py-3">
                <span>
                  <span className="block font-semibold">{nameByCard.get(h.card_id)}</span>
                  <time dateTime={h.created_at} className="block text-sm text-ink-soft">{dateTime.format(new Date(h.created_at))}</time>
                </span>
                <span className="font-bold">{h.type === "redeem" ? "Resgate" : `${h.amount > 0 ? "+" : ""}${h.amount} ${Math.abs(h.amount) === 1 ? "ponto" : "pontos"}`}</span>
              </li>
            ))}
            {history.length === 0 && <li className="py-5">Nenhum ponto lançado ainda.</li>}
          </ul>
        </section>
      </div>
    </>
  );
}
