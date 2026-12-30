import Link from "next/link";
import { SHOP } from "@/lib/config";

export default function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label={`${SHOP.name} home`}>
      <span className="grid size-11 rotate-[-6deg] place-items-center rounded-2xl bg-sun text-2xl shadow-[0_4px_0_#f5c518]">🧸</span>
      <span className="leading-none">
        <span className={`block font-display text-2xl font-bold ${light ? "text-white" : "text-ink"}`}>
          Little <span className="text-ocean">Factory</span>
        </span>
        <span className={`mt-1 block text-[11px] font-bold tracking-wide ${light ? "text-white/70" : "text-slate-500"}`}>{SHOP.tagline}</span>
      </span>
    </Link>
  );
}
