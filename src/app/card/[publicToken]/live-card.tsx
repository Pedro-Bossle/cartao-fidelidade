"use client";

import { useEffect, useRef, useState } from "react";
import { LoyaltyCard } from "@/components/loyalty-card";
import { cardProgress } from "@/lib/cards/progress";
import type { PublicCard } from "@/lib/cards/public";
import { formatToken, qrPayload } from "@/lib/cards/token-format";

const POLL_MS = 3000;
const NOTICE_MS = 6000;

/** Cartão web que se atualiza sozinho enquanto está na tela. */
export function LiveCard({ initial }: { initial: PublicCard }) {
  const [card, setCard] = useState(initial);
  const [animateFrom, setAnimateFrom] = useState<number>();
  const [notice, setNotice] = useState<string>();
  const latest = useRef(initial);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let noticeTimer: ReturnType<typeof setTimeout>;
    let stopped = false;

    async function refresh() {
      clearTimeout(timer);
      if (document.hidden) return; // volta a consultar quando a tela reabrir
      try {
        const response = await fetch(`/api/cards/${initial.token}`, { cache: "no-store" });
        if (response.ok && !stopped) {
          const next: PublicCard = await response.json();
          const before = latest.current;
          latest.current = next;
          if (next.updatedAt !== before.updatedAt) {
            setCard(next);
            setAnimateFrom(next.points > before.points ? before.points : undefined);
            setNotice(noticeText(before, next));
            clearTimeout(noticeTimer);
            noticeTimer = setTimeout(() => setNotice(undefined), NOTICE_MS);
          }
        }
      } catch {
        // sem internet: mantém o último estado e tenta de novo
      }
      if (!stopped) {
        clearTimeout(timer);
        timer = setTimeout(refresh, POLL_MS);
      }
    }

    timer = setTimeout(refresh, POLL_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearTimeout(noticeTimer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [initial.token]);

  const { store } = card;
  return (
    <>
      <div role="status" className="fixed inset-x-0 bottom-4 z-10 mx-auto w-full max-w-[420px] px-4">
        {notice && (
          <p className="notice-in rounded-2xl bg-ink px-5 py-4 font-semibold text-white shadow-lg">{notice}</p>
        )}
      </div>
      <LoyaltyCard
        store={store}
        points={card.points}
        customerName={card.customerName}
        animateFrom={animateFrom}
        qr={{ value: qrPayload(card.token), caption: formatToken(card.token) }}
      />
      <p className="mt-6 text-center font-semibold">Mostre este QR no caixa para pontuar</p>
      {store.rules_text && (
        <p className="mx-auto mt-2 max-w-[38ch] text-center leading-relaxed text-ink-soft">{store.rules_text}</p>
      )}
    </>
  );
}

function noticeText(before: PublicCard, next: PublicCard): string {
  const { balance, rewardReady } = cardProgress(next.points, next.store.points_goal);
  if (next.rewardsRedeemed > before.rewardsRedeemed) return `Prêmio resgatado: ${next.store.reward_name}`;
  if (rewardReady) return `Prêmio disponível: ${next.store.reward_name}`;
  return `Seus pontos foram atualizados: ${balance}`;
}
