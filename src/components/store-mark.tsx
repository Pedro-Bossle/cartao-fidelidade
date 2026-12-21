import type { PublicStore } from "@/lib/cards/public";
import { StampGlyph } from "./icons";

/** Logo da loja; sem logo enviado, usa o carimbo dela. */
export function StoreMark({ store, className = "size-10" }: { store: PublicStore; className?: string }) {
  if (store.logo_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={store.logo_url} alt="" className={`${className} rounded-full object-cover`} />;
  }
  return (
    <span
      className={`${className} grid shrink-0 place-items-center rounded-full`}
      style={{ background: store.label_color, color: store.bg_color }}
    >
      <StampGlyph icon={store.stamp_icon} className="size-[62%]" />
    </span>
  );
}
