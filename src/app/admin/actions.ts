"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { signIn, signOut } from "@/lib/auth";
import { withinLimit } from "@/lib/http";

const credentials = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(200),
});

export type LoginState = { message?: string; email?: string };

export async function login(_previous: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").slice(0, 200);
  const parsed = credentials.safeParse({ email, password: form.get("password") });
  if (!parsed.success) return { message: "Preencha o e-mail e a senha.", email };

  const allowed =
    (await withinLimit("login", 40, 600)) &&
    (await withinLimit("login", 10, 600, parsed.data.email));
  if (!allowed) return { message: "Muitas tentativas. Espere 10 minutos e tente de novo.", email };

  if (!(await signIn(parsed.data.email, parsed.data.password))) {
    return { message: "E-mail ou senha incorretos.", email };
  }
  redirect("/admin");
}

export async function logout() {
  await signOut();
  redirect("/admin/login");
}
