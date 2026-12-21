import { randomBytes } from "node:crypto";

export { formatToken, qrPayload } from "./token-format";

// Sem I, L, O e U: não dá para confundir com 1, 0 e V ao digitar no caixa.
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const LENGTH = 12; // 60 bits aleatórios

/** Código público do cartão: vai no QR e na URL do cartão web. */
export function newPublicToken(): string {
  // 256 é múltiplo de 32, então o resto não favorece nenhum caractere
  return Array.from(randomBytes(LENGTH), (b) => ALPHABET[b % 32]).join("");
}

/** Segredo entre o servidor e o iPhone. Nunca muda depois de criado. */
export function newAppleAuthToken(): string {
  return randomBytes(24).toString("hex");
}

/** Aceita QR, código com ou sem hífen, minúsculas e as trocas comuns (O→0, I/L→1). */
export function parseToken(input: string): string | null {
  const token = input
    .trim()
    .toUpperCase()
    .replace(/^CARD:/, "")
    .replace(/[\s-]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  return token.length === LENGTH && [...token].every((c) => ALPHABET.includes(c)) ? token : null;
}
