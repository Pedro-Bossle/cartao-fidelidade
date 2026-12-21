import { z } from "zod";

// Variável vazia no .env conta como não configurada.
const optional = z
  .string()
  .trim()
  .transform((v) => v || undefined)
  .optional();

const schema = z.object({
  APP_URL: optional,
  WALLET_MODE: z.preprocess((v) => v || "auto", z.enum(["sandbox", "auto", "live"])),
  NEXT_PUBLIC_SUPABASE_URL: optional,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: optional,
  SUPABASE_SERVICE_ROLE_KEY: optional,
  APPLE_TEAM_IDENTIFIER: optional,
  APPLE_PASS_TYPE_IDENTIFIER: optional,
  APPLE_PASS_CERT_PEM_BASE64: optional,
  APPLE_PASS_KEY_PEM_BASE64: optional,
  APPLE_PASS_KEY_PASSPHRASE: optional,
  APPLE_WWDR_CERT_PEM_BASE64: optional,
  GOOGLE_WALLET_ISSUER_ID: optional,
  GOOGLE_SERVICE_ACCOUNT_EMAIL: optional,
  GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: optional,
  CARD_TOKEN_SECRET: optional,
});

export type Env = z.infer<typeof schema>;
type Source = Record<string, string | undefined>;

export function readEnv(source: Source = process.env): Env {
  return schema.parse(source);
}

/** Supabase configurado? Configuração pela metade é erro, não Sandbox silencioso. */
export function supabaseConfig(env: Env = readEnv()) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url && !anonKey && !serviceKey) return null;
  if (!url || !anonKey || !serviceKey) {
    throw new Error(
      "Supabase configurado pela metade: preencha NEXT_PUBLIC_SUPABASE_URL, " +
        "NEXT_PUBLIC_SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY, ou deixe as três vazias.",
    );
  }
  return { url, anonKey, serviceKey };
}

const APPLE_REQUIRED = [
  "APPLE_TEAM_IDENTIFIER",
  "APPLE_PASS_TYPE_IDENTIFIER",
  "APPLE_PASS_CERT_PEM_BASE64",
  "APPLE_PASS_KEY_PEM_BASE64",
  "APPLE_WWDR_CERT_PEM_BASE64",
] as const;

// O JSON inteiro da Service Account em base64 já traz o e-mail dentro.
const googleRequired = (env: Env): (keyof Env)[] => {
  const key = env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;
  const isJsonBase64 = !!key && !key.includes("PRIVATE KEY");
  return isJsonBase64
    ? ["GOOGLE_WALLET_ISSUER_ID", "GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY"]
    : [
        "GOOGLE_WALLET_ISSUER_ID",
        "GOOGLE_SERVICE_ACCOUNT_EMAIL",
        "GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY",
      ];
};

export type ProviderStatus = {
  /** live: chama a API real. sandbox: simulado. error: WALLET_MODE=live sem credencial. */
  state: "live" | "sandbox" | "error";
  missing: string[];
};

/** Decide, por carteira, se usa a integração real ou a simulação. */
export function walletStatus(env: Env = readEnv()): {
  mode: Env["WALLET_MODE"];
  apple: ProviderStatus;
  google: ProviderStatus;
} {
  const resolve = (required: readonly (keyof Env)[]): ProviderStatus => {
    const missing = required.filter((k) => !env[k]);
    if (env.WALLET_MODE === "sandbox") return { state: "sandbox", missing };
    if (missing.length === 0) return { state: "live", missing };
    return { state: env.WALLET_MODE === "live" ? "error" : "sandbox", missing };
  };
  return {
    mode: env.WALLET_MODE,
    apple: resolve(APPLE_REQUIRED),
    google: resolve(googleRequired(env)),
  };
}
