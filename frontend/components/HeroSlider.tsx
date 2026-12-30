"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";

const SLIDES = [
  {
    kicker: "Play • Learn • Grow",
    title: ["Big Fun.", "Bright Little Minds."],
    text: "Toys, games and gifts for every little explorer.",
    cta: { label: "Explore the collection", href: "/products" },
    bg: "from-amber-100 via-orange-50 to-sky-100",
    emojis: ["🧸", "🧱", "🚂", "🌈", "🎨"],
  },
  {
    kicker: "Vroom vroom!",
    title: ["RC Cars &", "Racing Fun"],
    text: "Rock crawlers, stunt cars, drones and more.",
    cta: { label: "Shop RC toys", href: "/products?category=remote-control" },
    bg: "from-sky-100 via-indigo-50 to-cyan-100",
    photo: "/images/rc-vehicles.jpg",
  },
  {
    kicker: "Smart play",
    title: ["Learning &", "Board Games"],
    text: "Puzzles, STEM kits, craft boxes and family games.",
    cta: { label: "Shop learning toys", href: "/products?category=learning-stem,puzzles,board-games" },
    bg: "from-emerald-100 via-lime-50 to-yellow-100",
    photo: "/images/educational-games.jpg",
  },
  {
    kicker: "Dress up & pretend",
    title: ["Dolls &", "Pretend Play"],
    text: "Dolls, kitchen sets and make-believe favourites.",
    cta: { label: "Shop dolls", href: "/products?category=dolls,pretend-play" },
    bg: "from-pink-100 via-rose-50 to-violet-100",
    photo: "/images/dolls-cars-toys.jpg",
  },
];

export default function HeroSlider() {
  const [i, setI] = useState(0);
  const go = (d: number) => setI((x) => (x + d + SLIDES.length) % SLIDES.length);

  useEffect(() => {
    const t = setInterval(() => go(1), 6000);
    return () => clearInterval(t);
  }, [i]);

  const s = SLIDES[i];
  return (
    <section className={`relative overflow-hidden rounded-[32px] bg-gradient-to-br ${s.bg} transition-colors duration-500`}>
      <div className="grid min-h-[340px] items-center gap-6 px-8 py-10 md:grid-cols-2 md:px-16">
        <div key={i} className="animate-pop">
          <span className="inline-block rounded-full bg-white px-3 py-1 text-xs font-extrabold text-amber-700 shadow-sm">{s.kicker}</span>
          <h1 className="mt-4 font-display text-4xl font-bold leading-[1.05] sm:text-6xl">
            <span className="text-ocean">{s.title[0]}</span>
            <br />
            <span className="text-coral">{s.title[1]}</span>
          </h1>
          <p className="mt-4 max-w-md text-lg text-slate-600">{s.text}</p>
          <Link href={s.cta.href} className="mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 font-extrabold text-white shadow-[0_5px_0_#000a] transition hover:-translate-y-0.5">
            {s.cta.label} <ArrowRight className="size-4" />
          </Link>
        </div>

        <div className="relative hidden h-72 md:block">
          {s.photo ? (
            <div key={s.photo} className="animate-pop absolute inset-0 rotate-2 overflow-hidden rounded-[28px] border-[6px] border-white shadow-xl">
              <Image src={s.photo} alt="" fill sizes="50vw" className="object-cover" priority={i === 1} />
            </div>
          ) : (
            <div className="relative size-full">
              {s.emojis!.map((e, k) => (
                <span
                  key={k}
                  className="absolute drop-shadow-[0_10px_10px_rgba(0,0,0,.15)]"
                  style={{
                    fontSize: k === 0 ? "11rem" : "4.5rem",
                    left: ["38%", "4%", "8%", "76%", "70%"][k],
                    top: ["10%", "8%", "62%", "4%", "66%"][k],
                  }}
                >
                  {e}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <button onClick={() => go(-1)} className="absolute left-3 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white shadow-md hover:scale-110" aria-label="Previous slide">
        <ChevronLeft className="size-5" />
      </button>
      <button onClick={() => go(1)} className="absolute right-3 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white shadow-md hover:scale-110" aria-label="Next slide">
        <ChevronRight className="size-5" />
      </button>
      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2">
        {SLIDES.map((_, k) => (
          <button key={k} onClick={() => setI(k)} className={`h-2.5 rounded-full transition-all ${k === i ? "w-7 bg-ink" : "w-2.5 bg-ink/25"}`} aria-label={`Slide ${k + 1}`} />
        ))}
      </div>
    </section>
  );
}
