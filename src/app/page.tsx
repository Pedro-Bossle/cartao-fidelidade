import Link from "next/link";
import { TechFooter, Wordmark } from "@/components/dev-bossle";
import { HeroCard } from "@/components/hero-card";
import { StoreMark } from "@/components/store-mark";
import { DEMO_USERS } from "@/lib/auth/demo";
import { findStore, toPublicStore } from "@/lib/cards/public";
import { usingLocalDatabase } from "@/lib/db";

export const dynamic = "force-dynamic";

const STEPS = [
  ["O cliente lê o QR do balcão", "Informa nome e WhatsApp. Não baixa aplicativo nem cria senha."],
  ["O cartão entra na carteira do celular", "Apple Wallet no iPhone, Google Wallet no Android, com as cores da loja."],
  ["No caixa, a loja escaneia e pontua", "Os pontos mudam sozinhos no celular do cliente."],
  ["Perto da loja, o cartão aparece", "Na tela de bloqueio, com os pontos e quanto falta para o prêmio."],
];

export default async function Home() {
  const demo = usingLocalDatabase();
  const slugs = demo ? DEMO_USERS.flatMap((u) => u.slug ?? []) : [];
  const stores = (await Promise.all(slugs.map(findStore))).flatMap((s) => (s ? toPublicStore(s) : []));

  return (
    <div className="min-h-dvh bg-night text-white [--focus:var(--color-mint)]">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <header className="flex items-center justify-between py-6">
          <Wordmark className="text-xl" />
          <Link href="/admin" className="flex min-h-11 items-center font-semibold underline underline-offset-4">
            Entrar no painel
          </Link>
        </header>

        <main>
          <section className="grid items-center gap-12 pt-8 pb-20 lg:grid-cols-[1.15fr_1fr] lg:gap-20 lg:pt-14 lg:pb-28">
            <div>
              <h1 className="text-[clamp(2.4rem,6.2vw,4.6rem)] leading-[1.02] font-extrabold tracking-[-0.035em] text-balance">
                O cartão fidelidade que ninguém esquece em casa
              </h1>
              <p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-mist">
                Ele fica na carteira do celular do seu cliente, soma pontos no caixa e avisa quando
                ele passa perto da sua loja.
              </p>
              <a
                href="https://devbossle.com.br/contato"
                className="mt-8 inline-flex min-h-13 items-center rounded-xl border-2 border-mint px-6 font-bold"
              >
                Quero na minha loja
              </a>
            </div>
            {stores.length > 0 && <HeroCard stores={stores} />}
          </section>

          <section className="border-t border-line py-16 lg:py-20">
            <h2 className="text-3xl font-extrabold tracking-tight">Do balcão ao prêmio</h2>
            <ol className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map(([title, text], i) => (
                <li key={title}>
                  <span className="text-2xl font-extrabold text-mint">{i + 1}</span>
                  <h3 className="mt-2 text-lg leading-snug font-bold">{title}</h3>
                  <p className="mt-2 leading-relaxed text-mist">{text}</p>
                </li>
              ))}
            </ol>
          </section>

          {stores.length > 0 && (
            <section className="border-t border-line py-16 lg:py-20">
              <h2 className="text-3xl font-extrabold tracking-tight">Faça o papel do cliente</h2>
              <p className="mt-3 max-w-[60ch] text-mist">
                Abra a página que o QR do balcão mostra e crie um cartão. As lojas são fictícias.
              </p>
              <ul className="mt-8 grid gap-4 md:grid-cols-3">
                {stores.map((s) => (
                  <li key={s.slug}>
                    <Link
                      href={`/c/${s.slug}`}
                      className="flex h-full items-center gap-4 rounded-2xl p-5"
                      style={{ background: s.bg_color, color: s.fg_color }}
                    >
                      <StoreMark store={s} className="size-12" />
                      <span>
                        <span className="block font-bold">{s.name}</span>
                        <span className="block text-sm">{s.points_goal} pontos valem {s.reward_name}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </main>
        <TechFooter className="border-t border-line py-8" />
      </div>
    </div>
  );
}
