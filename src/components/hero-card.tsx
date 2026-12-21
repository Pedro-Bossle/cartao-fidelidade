"use client";

import { useState } from "react";
import type { PublicStore } from "@/lib/cards/public";
import { LoyaltyCard } from "./loyalty-card";

/** O produto em miniatura: escolha a loja e carimbe o cartão. */
export function HeroCard({ stores }: { stores: PublicStore[] }) {
  const [index, setIndex] = useState(0);
  const [points, setPoints] = useState(() => stores.map((s) => s.points_goal - 3));
  const [animateFrom, setAnimateFrom] = useState<number>();
  const store = stores[index];
  const current = points[index];
  const complete = current >= store.points_goal;

  function stamp() {
    setAnimateFrom(complete ? undefined : current);
    setPoints(points.map((p, i) => (i === index ? (complete ? 0 : p + 1) : p)));
  }

  return (
    <div className="mx-auto w-full max-w-[380px]">
      <div className="mb-5 flex gap-2" role="group" aria-label="Loja de exemplo">
        {stores.map((s, i) => (
          <button
            key={s.slug}
            type="button"
            aria-pressed={i === index}
            onClick={() => { setIndex(i); setAnimateFrom(undefined); }}
            className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-line px-2 text-sm font-semibold text-mist aria-pressed:border-mint aria-pressed:text-white"
          >
            <span className="size-3 rounded-full ring-1 ring-white/30" style={{ background: s.bg_color }} />
            {{ coffee: "Café", scissors: "Barbearia", paw: "Pet shop", star: s.name }[s.stamp_icon]}
          </button>
        ))}
      </div>
      <LoyaltyCard store={store} points={current} customerName="Você" animateFrom={animateFrom} />
      <button
        type="button"
        onClick={stamp}
        className="mt-5 min-h-13 w-full rounded-xl bg-mint text-lg font-bold text-night active:translate-y-px"
      >
        {complete ? "Resgatar prêmio" : "Dar 1 ponto"}
      </button>
    </div>
  );
}
