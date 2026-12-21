"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LoyaltyCard } from "@/components/loyalty-card";
import { Stamps } from "@/components/stamps";
import type { PublicCard, PublicStore } from "@/lib/cards/public";
import { maskWhatsapp } from "@/lib/cards/whatsapp";

type Joined = { card: PublicCard; created: boolean };
type Problem = { field?: "name" | "whatsapp"; message: string };

export function JoinFlow({ store, platform }: { store: PublicStore; platform: "apple" | "google" }) {
  const [joined, setJoined] = useState<Joined>();
  return joined ? (
    <CardReady {...joined} platform={platform} />
  ) : (
    <JoinForm store={store} onJoin={setJoined} />
  );
}

function JoinForm({ store, onJoin }: { store: PublicStore; onJoin: (j: Joined) => void }) {
  const [whatsapp, setWhatsapp] = useState("");
  const [problem, setProblem] = useState<Problem>();
  const [sending, setSending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name")).trim();
    if (name.length < 2) return setProblem({ field: "name", message: "Escreva seu nome." });
    setSending(true);
    setProblem(undefined);
    try {
      const response = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: store.slug, name, whatsapp }),
      });
      const data = await response.json();
      if (response.ok) return onJoin(data);
      setProblem({ field: data.error === "invalid_whatsapp" ? "whatsapp" : undefined, message: data.message });
    } catch {
      setProblem({ message: "Sem conexão com a loja. Confira a internet e toque de novo." });
    }
    setSending(false);
  }

  const input =
    "mt-1.5 h-13 w-full rounded-xl border-2 border-[#c9d2ce] bg-white px-4 text-lg aria-invalid:border-[#b3261e]";
  const describe = (field: Problem["field"]) => ({
    "aria-invalid": problem?.field === field && problem !== undefined,
    "aria-describedby": problem?.field === field ? "problema" : undefined,
  });

  return (
    <>
      <div className="mx-auto w-full max-w-md px-6 pt-8 pb-9">
        <h1 className="text-[2rem] leading-[1.08] font-extrabold tracking-[-0.025em] text-balance">
          Junte {store.points_goal} pontos e ganhe {store.reward_name}
        </h1>
        <div className="mt-7">
          <Stamps store={store} points={0} />
        </div>
      </div>
      <div className="flex-1 rounded-t-[28px] bg-white text-ink">
        <form onSubmit={submit} noValidate className="mx-auto w-full max-w-md px-6 pt-8 pb-10">
          <label className="block font-semibold">
            Nome
            <input name="name" autoComplete="name" maxLength={80} className={input} {...describe("name")} />
          </label>
          <label className="mt-5 block font-semibold">
            WhatsApp
            <input
              name="whatsapp"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="(54) 99999-0000"
              value={whatsapp}
              onChange={(e) => setWhatsapp(maskWhatsapp(e.target.value))}
              className={input}
              {...describe("whatsapp")}
            />
          </label>
          <p id="problema" role="alert" className="mt-3 font-medium text-[#b3261e] empty:hidden">
            {problem?.message}
          </p>
          <button
            type="submit"
            disabled={sending}
            className="mt-6 min-h-14 w-full rounded-xl text-lg font-bold active:translate-y-px disabled:opacity-60"
            style={{ background: store.bg_color, color: store.fg_color }}
          >
            {sending ? "Criando cartão…" : "Criar meu cartão"}
          </button>
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            Já tem cartão aqui? Use o mesmo WhatsApp e ele volta com seus pontos. A loja guarda seu
            nome e WhatsApp para identificar o cartão.
          </p>
          {store.rules_text && (
            <p className="mt-6 border-t border-[#dfe5e2] pt-5 leading-relaxed text-ink-soft">{store.rules_text}</p>
          )}
        </form>
      </div>
    </>
  );
}

function CardReady({ card, created, platform }: Joined & { platform: "apple" | "google" }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus();
  }, []);

  const wallets = [
    { id: "apple", label: "Adicionar à Apple Wallet" },
    { id: "google", label: "Adicionar ao Google Wallet" },
  ].sort((a) => (a.id === platform ? -1 : 1));

  return (
    <div className="mt-7 flex-1 rounded-t-[28px] bg-white text-ink">
      <div className="mx-auto w-full max-w-md px-6 pt-8 pb-10">
        <h1 ref={heading} tabIndex={-1} className="text-[1.7rem] leading-tight font-extrabold tracking-tight outline-none">
          {created ? `Pronto, ${card.customerName}! Seu cartão está ativo` : "Encontramos seu cartão"}
        </h1>
        <div className="mt-6">
          <LoyaltyCard store={card.store} points={card.points} customerName={card.customerName} />
        </div>
        <Link
          href={`/card/${card.token}`}
          className="mt-6 flex min-h-14 items-center justify-center rounded-xl text-lg font-bold"
          style={{ background: card.store.bg_color, color: card.store.fg_color }}
        >
          Abrir meu cartão web
        </Link>
        {/* As carteiras entram com o simulador; até lá, os botões ficam desligados. */}
        <div className="mt-3 grid gap-3">
          {wallets.map((w) => (
            <button key={w.id} type="button" disabled className="min-h-14 rounded-xl border-2 border-[#c9d2ce] font-bold text-ink-soft">
              {w.label} <span className="font-medium">(em breve)</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
