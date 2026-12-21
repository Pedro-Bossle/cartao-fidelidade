/** Textos e números derivados dos pontos, iguais em todas as telas e nas carteiras. */
export function cardProgress(points: number, goal: number) {
  const remaining = Math.max(goal - points, 0);
  return {
    balance: `${points}/${goal}`,
    remaining,
    remainingLabel: remaining === 1 ? "Falta" : "Faltam",
    remainingText: `${remaining} ${remaining === 1 ? "ponto" : "pontos"}`,
    rewardReady: remaining === 0,
  };
}
