"use client";

import { useActionState, useState } from "react";
import { login, type LoginState } from "../actions";

type Demo = { users: { email: string; label: string }[]; password: string };

export function LoginForm({ demo }: { demo?: Demo }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const input = "mt-1.5 h-13 w-full rounded-xl border-2 border-line bg-panel px-4 text-lg";

  return (
    <>
      <form action={action} className="mt-8">
        <label className="block font-semibold">
          E-mail
          <input name="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
        </label>
        <label className="mt-5 block font-semibold">
          Senha
          <input name="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
        </label>
        <p role="alert" className="mt-3 font-medium text-[#ff9d94] empty:hidden">{state.message}</p>
        <button type="submit" disabled={pending} className="mt-6 min-h-14 w-full rounded-xl bg-mint text-lg font-bold text-night active:translate-y-px disabled:opacity-60">
          {pending ? "Entrando…" : "Entrar"}
        </button>
      </form>
      {demo && (
        <section className="mt-10 border-t border-line pt-6">
          <h2 className="font-bold">Contas de demonstração</h2>
          <p className="mt-1 text-mist">Toque em uma para preencher. A senha é {demo.password} em todas.</p>
          <ul className="mt-4 grid gap-2">
            {demo.users.map((u) => (
              <li key={u.email}>
                <button type="button" onClick={() => { setEmail(u.email); setPassword(demo.password); }} className="min-h-14 w-full rounded-xl border border-line px-4 py-2 text-left hover:border-mint">
                  <span className="block font-semibold">{u.label}</span>
                  <span className="block text-sm text-mist">{u.email}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
