// Parte sem dependência do Node, usada também no navegador.

/** Conteúdo gravado no QR do cartão. */
export const qrPayload = (token: string) => `CARD:${token}`;

/** Forma legível, para digitar quando a câmera falhar: 9WQ2-KLM8-ZR4T */
export const formatToken = (token: string) => token.match(/.{1,4}/g)!.join("-");
