import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TechFooter } from "@/components/dev-bossle";
import { findPublicCard } from "@/lib/cards/public";
import { LiveCard } from "./live-card";

export const metadata: Metadata = {
  title: "Meu cartão fidelidade",
  robots: { index: false }, // o link é pessoal
};

export default async function CardPage({ params }: { params: Promise<{ publicToken: string }> }) {
  const card = await findPublicCard((await params).publicToken);
  if (!card) notFound();
  return (
    <div
      className="min-h-dvh text-ink"
      style={{ background: `color-mix(in oklab, ${card.store.bg_color} 16%, white)` }}
    >
      <main className="mx-auto w-full max-w-[420px] px-4 pt-6 pb-8">
        <LiveCard initial={card} />
      </main>
      <TechFooter className="pb-8" />
    </div>
  );
}
