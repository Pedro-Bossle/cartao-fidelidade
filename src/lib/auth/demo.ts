// Contas do modo Sandbox. Existem só no banco local, nunca no Supabase.
export const DEMO_PASSWORD = "demo1234";
export const DEMO_USERS: { email: string; label: string; slug?: string }[] = [
  { email: "cafe@demo.com", label: "Café Vindima", slug: "cafe-vindima" },
  { email: "barbearia@demo.com", label: "Barbearia Dom Tesoura", slug: "barbearia-dom-tesoura" },
  { email: "petshop@demo.com", label: "Pet Shop Focinho Gelado", slug: "focinho-gelado" },
  { email: "admin@demo.com", label: "Super admin (Dev Bossle)" },
];
