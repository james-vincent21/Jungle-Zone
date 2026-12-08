"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Baby, ChefHat, HardHat, ShieldCheck, Sparkles, MessageCircle, MapPin } from "lucide-react";

// Rotating panel used on login and sign-up: one slide per service JungleZone offers.
export const SHOWCASE = [
  { key: "babysitting", label: "Babysitting", line: "Trusted sitters and nannies near you", img: "/img/service-babysitting.jpg", Icon: Baby, tint: "from-emerald-900/80" },
  { key: "cleaning", label: "Cleaning", line: "Home cleaners for houses and flats near you", img: "/img/service-cleaning.jpg", Icon: Sparkles, tint: "from-sky-900/80" },
  { key: "cooking", label: "Cooking", line: "Home cooks and private chefs", img: "/img/service-cooking-home.jpg", Icon: ChefHat, tint: "from-orange-900/80" },
  { key: "labour", label: "Builders & Labour", line: "Skilled site workers by trade and day rate", img: "/img/service-labour.jpg", Icon: HardHat, tint: "from-amber-900/80" },
];

const PERKS = [
  { Icon: MapPin, text: "Search by postcode" },
  { Icon: MessageCircle, text: "Message directly" },
  { Icon: ShieldCheck, text: "Admin-checked profiles" },
];

const INTERVAL = 4000;

export default function ServiceShowcase({ className = "", compact = false, focus }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setActive((a) => (a + 1) % SHOWCASE.length), INTERVAL);
    return () => clearInterval(id);
  }, []);

  // A chosen service (e.g. the selected sign-up card) takes over the panel.
  const focusIndex = SHOWCASE.findIndex((s) => s.key === focus);
  const shown = focusIndex >= 0 ? focusIndex : active;
  const current = SHOWCASE[shown];

  return (
    <div className={`jz-motion relative overflow-hidden rounded-3xl bg-gray-900 shadow-2xl shadow-brandColor/20 ${compact ? "h-56 sm:h-64" : "h-[420px] lg:h-[520px]"} ${className}`}>
      {SHOWCASE.map((s, i) => (
        <div key={s.key} aria-hidden={i !== shown} className={`absolute inset-0 transition-opacity duration-1000 ${i === shown ? "opacity-100" : "opacity-0"}`}>
          <Image
            src={s.img}
            alt=""
            fill
            sizes="(min-width: 1024px) 600px, 100vw"
            priority={i === 0}
            className="object-cover"
            style={i === shown ? { animation: `jzKenBurns ${INTERVAL + 1500}ms ease-out forwards` } : undefined}
          />
          <div className={`absolute inset-0 bg-gradient-to-t ${s.tint} via-black/20 to-transparent`} />
        </div>
      ))}

      {/* Orbiting service icons */}
      {!compact && (
        <div className="pointer-events-none absolute right-6 top-6 h-28 w-28">
          <div className="absolute inset-0 rounded-full border border-white/25" style={{ animation: "jzOrbit 18s linear infinite" }}>
            {SHOWCASE.map((s, i) => {
              const angle = (i / SHOWCASE.length) * 2 * Math.PI;
              return (
                <span
                  key={s.key}
                  className={`absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full shadow-lg transition-colors duration-500 ${i === shown ? "bg-brandColor text-white" : "bg-white/90 text-gray-700"}`}
                  style={{ left: `${50 + 50 * Math.cos(angle)}%`, top: `${50 + 50 * Math.sin(angle)}%` }}
                >
                  <s.Icon className="h-4 w-4" style={{ animation: "jzOrbit 18s linear infinite reverse" }} />
                </span>
              );
            })}
          </div>
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
        <div key={current.key} className="animate-[fadeUp_0.6s_ease-out]">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-white backdrop-blur" style={{ animation: "jzFloat 3s ease-in-out infinite" }}>
            <current.Icon className="h-3.5 w-3.5" /> {current.label}
          </span>
          <p className={`mt-3 font-poppins font-semibold leading-snug text-white ${compact ? "text-lg" : "text-2xl"}`}>{current.line}</p>
        </div>

        {!compact && (
          <ul className="mt-5 flex flex-wrap gap-2">
            {PERKS.map(({ Icon, text }, i) => (
              <li key={text} className="inline-flex animate-[fadeUp_0.6s_ease-out_both] items-center gap-1.5 rounded-lg bg-black/30 px-2.5 py-1.5 text-xs text-white/90 backdrop-blur" style={{ animationDelay: `${300 + i * 150}ms` }}>
                <Icon className="h-3.5 w-3.5 text-[#a7d27a]" /> {text}
              </li>
            ))}
          </ul>
        )}

        {focusIndex < 0 && (
          <div className="mt-5 flex gap-1.5">
            {SHOWCASE.map((s, i) => (
              <button key={s.key} type="button" onClick={() => setActive(i)} aria-label={`Show ${s.label}`} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
                {i === shown && <span key={`${shown}`} className="block h-full origin-left bg-white" style={{ animation: `jzProgress ${INTERVAL}ms linear forwards` }} />}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
