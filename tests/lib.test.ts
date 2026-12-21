import { describe, expect, it } from "vitest";
import { createSession, readSession, SESSION_SECONDS } from "@/lib/auth/local-session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { cardProgress } from "@/lib/cards/progress";
import { formatToken, newPublicToken, parseToken, qrPayload } from "@/lib/cards/tokens";
import { maskWhatsapp, normalizeWhatsapp } from "@/lib/cards/whatsapp";
import { readEnv, supabaseConfig, walletStatus } from "@/lib/env";

describe("código do cartão", () => {
  it("lê o QR, o código digitado e as trocas comuns", () => {
    const token = newPublicToken();
    expect(parseToken(qrPayload(token))).toBe(token);
    expect(parseToken(formatToken(token).toLowerCase())).toBe(token);
    expect(parseToken("o1il-2345-6789")).toBe("011123456789");
  });
  it.each(["", "CARD:", "123", "https://exemplo.com", "ABCDABCDABC!"])("recusa %j", (v) => {
    expect(parseToken(v)).toBeNull();
  });
});

describe("WhatsApp", () => {
  it.each([
    ["(54) 99999-0000", "5554999990000"],
    ["+55 54 99999-0000", "5554999990000"],
    ["54999990000", "5554999990000"],
    ["55999990000", "5555999990000"], // DDD 55 (Santa Maria) não é o código do país
    ["99999-0000", null],
    ["5432210000", null],
  ])("%s", (input, expected) => expect(normalizeWhatsapp(input)).toBe(expected));
  it("mascara enquanto digita", () => {
    expect(maskWhatsapp("5499")).toBe("(54) 99");
    expect(maskWhatsapp("+5554999990000")).toBe("(54) 99999-0000");
  });
});

it("textos de progresso", () => {
  expect(cardProgress(9, 10)).toMatchObject({ balance: "9/10", remainingText: "1 ponto", rewardReady: false });
  expect(cardProgress(12, 10)).toMatchObject({ remaining: 0, rewardReady: true });
});

it("senha", () => {
  const h = hashPassword("abc");
  expect(verifyPassword("abc", h)).toBe(true);
  expect(verifyPassword("abd", h)).toBe(false);
});

describe("modo das carteiras", () => {
  const apple = {
    APPLE_TEAM_IDENTIFIER: "T", APPLE_PASS_TYPE_IDENTIFIER: "p", APPLE_PASS_CERT_PEM_BASE64: "c",
    APPLE_PASS_KEY_PEM_BASE64: "k", APPLE_WWDR_CERT_PEM_BASE64: "w",
  };
  const states = (source: Record<string, string>) => {
    const s = walletStatus(readEnv(source));
    return [s.apple.state, s.google.state];
  };
  it("auto usa o real só onde há credencial", () => {
    expect(states({})).toEqual(["sandbox", "sandbox"]);
    expect(states(apple)).toEqual(["live", "sandbox"]);
  });
  it("sandbox nunca chama o real", () => {
    expect(states({ ...apple, WALLET_MODE: "sandbox" })).toEqual(["sandbox", "sandbox"]);
  });
  it("live acusa o que falta", () => {
    expect(states({ ...apple, WALLET_MODE: "live" })).toEqual(["live", "error"]);
  });
  it("aceita o JSON da Service Account em base64, sem e-mail separado", () => {
    expect(states({ GOOGLE_WALLET_ISSUER_ID: "1", GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: "eyJ0" }))
      .toEqual(["sandbox", "live"]);
  });
  it("Supabase pela metade é erro", () => {
    expect(supabaseConfig(readEnv({}))).toBeNull();
    expect(() => supabaseConfig(readEnv({ NEXT_PUBLIC_SUPABASE_URL: "x" }))).toThrow("pela metade");
  });
});

describe("sessão de demonstração", () => {
  const secret = "s".repeat(32);
  it("aceita a própria assinatura e recusa alteração, outro segredo e validade vencida", () => {
    const cookie = createSession("user-a", secret, 1000);
    expect(readSession(cookie, secret, 2000)).toBe("user-a");
    expect(readSession(cookie.replace("user-a", "user-b"), secret, 2000)).toBeNull();
    expect(readSession(cookie, "x".repeat(32), 2000)).toBeNull();
    expect(readSession(cookie, secret, 1000 + SESSION_SECONDS * 1000)).toBeNull();
    expect(readSession("lixo", secret)).toBeNull();
  });
});
