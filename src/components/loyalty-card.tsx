import type { PublicStore } from "@/lib/cards/public";
import { cardProgress } from "@/lib/cards/progress";
import { QrCode } from "./qr-code";
import { Stamps } from "./stamps";
import { StoreMark } from "./store-mark";

type Props = {
  store: PublicStore;
  points: number;
  customerName: string;
  /** Sem QR, a frente do cartão termina nos dados. */
  qr?: { value: string; caption: string };
  animateFrom?: number;
};

/** O cartão, com os mesmos campos e a mesma ordem do passe nas carteiras. */
export function LoyaltyCard({ store, points, customerName, qr, animateFrom }: Props) {
  const p = cardProgress(points, store.points_goal);
  return (
    <article
      className="w-full overflow-hidden rounded-[20px] shadow-[0_18px_40px_-18px_rgb(0_0_0/.55)]"
      style={{ background: store.bg_color, color: store.fg_color }}
      aria-label={`Cartão fidelidade ${store.name}`}
    >
      <header className="flex items-center gap-3 px-5 pt-5">
        <StoreMark store={store} />
        <p className="min-w-0 flex-1 text-[17px] leading-tight font-bold text-balance">{store.name}</p>
        <dl>
          <Field store={store} label="Pontos" align="right">
            <span className="text-2xl leading-none font-extrabold tabular-nums">{p.balance}</span>
          </Field>
        </dl>
      </header>

      <div className="mt-4 px-5 py-5" style={{ background: `color-mix(in srgb, ${store.fg_color} 7%, transparent)` }}>
        <Stamps store={store} points={points} animateFrom={animateFrom} />
      </div>

      <dl className="flex justify-between gap-4 px-5 pt-4 pb-5">
        {p.rewardReady ? (
          <Field store={store} label="Prêmio disponível">{store.reward_name}</Field>
        ) : (
          <>
            <Field store={store} label="Prêmio">{store.reward_name}</Field>
            <Field store={store} label={p.remainingLabel}>{p.remainingText}</Field>
          </>
        )}
        <Field store={store} label="Cliente" align="right">{customerName}</Field>
      </dl>

      {qr && (
        <div className="mx-auto mb-6 w-[62%] rounded-xl bg-white p-1 pb-2 text-center text-black">
          <QrCode value={qr.value} label="QR code do cartão, para mostrar no caixa" className="w-full" />
          <p className="text-sm font-semibold tabular-nums">{qr.caption}</p>
        </div>
      )}
    </article>
  );
}

function Field({ store, label, align = "left", children }: {
  store: PublicStore;
  label: string;
  align?: "left" | "right";
  children: React.ReactNode;
}) {
  return (
    <div className={`min-w-0 ${align === "right" ? "text-right" : ""}`}>
      <dt className="text-xs font-semibold" style={{ color: store.label_color }}>{label}</dt>
      <dd className="mt-0.5 font-semibold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}
