import type { PublicStore } from "@/lib/cards/public";
import { GiftGlyph, StampGlyph } from "./icons";

const MAX_STAMPS = 20;
// Inclinações fixas: parecem carimbadas à mão e não mudam entre servidor e navegador.
const TILT = [-9, 6, -3, 11, -6, 4, -12, 8, -2, 7];

/**
 * Faixa de carimbos. `animateFrom` marca a partir de qual carimbo animar,
 * para bater só os que acabaram de entrar.
 */
export function Stamps({
  store,
  points,
  animateFrom,
}: {
  store: PublicStore;
  points: number;
  animateFrom?: number;
}) {
  const goal = store.points_goal;
  const filled = Math.min(points, goal);

  if (goal > MAX_STAMPS) {
    return (
      <div className="h-4 overflow-hidden rounded-full" style={{ background: `color-mix(in srgb, ${store.label_color} 28%, transparent)` }}>
        <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${(filled / goal) * 100}%`, background: store.label_color }} />
      </div>
    );
  }

  const columns = goal <= 5 ? goal : goal <= 12 ? Math.ceil(goal / 2) : Math.ceil(goal / 3);
  return (
    <ol
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      aria-label={`${filled} de ${goal} carimbos`}
    >
      {Array.from({ length: goal }, (_, i) => {
        const on = i < filled;
        const last = i === goal - 1;
        const Glyph = last ? <GiftGlyph className="size-[56%]" /> : <StampGlyph icon={store.stamp_icon} className="size-[58%]" />;
        return (
          <li key={i} aria-hidden="true" className="relative mx-auto aspect-square w-full max-w-16">
            <span
              className="absolute inset-0 grid place-items-center rounded-full border-[1.5px] border-dashed"
              style={{ borderColor: `color-mix(in srgb, ${store.label_color} 65%, transparent)`, color: `color-mix(in srgb, ${store.label_color} 55%, transparent)` }}
            >
              {last && !on ? Glyph : null}
            </span>
            {on && (
              <span
                className={`absolute inset-0 grid place-items-center rounded-full ${animateFrom !== undefined && i >= animateFrom ? "stamp-in" : ""}`}
                style={{ background: store.label_color, color: store.bg_color, rotate: `${TILT[i % TILT.length]}deg` }}
              >
                {Glyph}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
