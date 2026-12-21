import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import { TechFooter } from "@/components/dev-bossle";
import { StoreMark } from "@/components/store-mark";
import { findStore, toPublicStore } from "@/lib/cards/public";
import { JoinFlow } from "./join-flow";

type Props = { params: Promise<{ slug: string }> };
const load = cache(findStore);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const store = await load((await params).slug);
  return { title: store ? `Cartão fidelidade ${store.name}` : "Loja não encontrada" };
}

export default async function StorePage({ params }: Props) {
  const found = await load((await params).slug);
  if (!found) notFound();
  const store = toPublicStore(found);
  const ua = (await headers()).get("user-agent") ?? "";
  const platform = /iPhone|iPad|Macintosh/.test(ua) ? "apple" : "google";

  return (
    <div className="flex min-h-dvh flex-col" style={{ background: store.bg_color, color: store.fg_color }}>
      <header className="mx-auto flex w-full max-w-md items-center gap-3 px-6 pt-7">
        <StoreMark store={store} className="size-11" />
        <p className="text-lg font-bold">{store.name}</p>
      </header>
      <main className="flex flex-1 flex-col">
        <JoinFlow store={store} platform={platform} />
      </main>
      <TechFooter className="bg-white pb-8 text-ink opacity-100" />
    </div>
  );
}
