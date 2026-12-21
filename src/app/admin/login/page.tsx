import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TechFooter, Wordmark } from "@/components/dev-bossle";
import { getSession } from "@/lib/auth";
import { DEMO_PASSWORD, DEMO_USERS } from "@/lib/auth/demo";
import { usingLocalDatabase } from "@/lib/db";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar no painel" };

export default async function LoginPage() {
  if (await getSession()) redirect("/admin");
  const demo = usingLocalDatabase() ? { users: DEMO_USERS, password: DEMO_PASSWORD } : undefined;
  return (
    <div className="flex min-h-dvh flex-col bg-night text-white [--focus:var(--color-mint)]">
      <main className="mx-auto w-full max-w-sm flex-1 px-6 pt-16">
        <Wordmark className="text-xl" />
        <h1 className="mt-10 text-3xl font-extrabold tracking-tight">Entrar no painel</h1>
        <LoginForm demo={demo} />
      </main>
      <TechFooter className="py-8" />
    </div>
  );
}
