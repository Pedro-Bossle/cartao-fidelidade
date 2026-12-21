import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-content-center gap-4 bg-night px-6 text-center text-white">
      <h1 className="text-3xl font-extrabold tracking-tight">Não encontramos esta página</h1>
      <p className="max-w-[42ch] text-mist">
        Leia de novo o QR do balcão ou confira se o link do cartão está completo.
      </p>
      <Link href="/" className="font-semibold underline underline-offset-4">Ir para o início</Link>
    </main>
  );
}
