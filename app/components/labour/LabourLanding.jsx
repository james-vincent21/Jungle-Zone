import Link from "next/link";
import { Suspense } from "react";
import { HardHat, Search, Send, ShieldCheck } from "lucide-react";
import LabourSearch from "./LabourSearch";
import LabourDisclaimer from "./LabourDisclaimer";
import { UK_CITIES } from "@/app/lib/labour/constants";

const steps = [
  { icon: Search, title: "Search", text: "Filter labourers by site location, radius, skill, day rate and the date you need them." },
  { icon: HardHat, title: "Shortlist", text: "Save the people you like and compare profiles, experience and self-declared CSCS cards." },
  { icon: Send, title: "Send a request", text: "The labourer gets an email. Their phone and email are shown to you only if they accept." },
  { icon: ShieldCheck, title: "Do your checks", text: "You check right to work, insurance and cards, then agree pay and hours directly." },
];

// Shared layout for /labour and /labour/[city].
export default function LabourLanding({ heading, intro, defaults, initial, currentCity = "" }) {
  return (
    <main className="bg-gray-50 pb-16 pt-24 lg:pt-32">
      <div className="container">
        <nav aria-label="Breadcrumb" className="mb-3 text-xs text-gray-500">
          <Link href="/" className="hover:text-brandColor">Home</Link> / <Link href="/labour" className="hover:text-brandColor">Labour</Link>
          {currentCity && <> / <span className="text-gray-700">{currentCity}</span></>}
        </nav>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-poppins text-3xl font-bold leading-tight text-gray-900 sm:text-4xl">{heading}</h1>
            <p className="mt-3 text-base leading-7 text-gray-600">{intro}</p>
          </div>
          <div className="flex gap-2">
            <Link href="/register-builder" className="rounded-lg bg-brandColor px-4 py-2.5 text-sm font-semibold text-white">I&apos;m a builder</Link>
            <Link href="/register-labourer" className="rounded-lg border border-brandColor bg-white px-4 py-2.5 text-sm font-semibold text-brandColor">List myself free</Link>
          </div>
        </div>

        <div className="mt-6">
          <Suspense fallback={null}>
            <LabourSearch defaults={defaults} initial={initial} />
          </Suspense>
        </div>

        <section className="mt-14">
          <h2 className="font-poppins text-2xl font-semibold text-gray-900">How it works</h2>
          <ol className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-gray-200 bg-white p-5">
                <s.icon className="h-6 w-6 text-brandColor" />
                <h3 className="mt-3 font-semibold text-gray-900">{i + 1}. {s.title}</h3>
                <p className="mt-1 text-sm leading-6 text-gray-600">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-10 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-gray-200 bg-white p-5">
            <h2 className="font-semibold text-gray-900">For labourers</h2>
            <p className="mt-2 text-sm leading-6 text-gray-600">Listing is free and JungleZone never charges workers a fee to find work. Set your day rate, skills, travel radius and the days you can work. You decide which builders get your contact details.</p>
            <Link href="/register-labourer" className="mt-3 inline-block text-sm font-semibold text-brandColor">Create a free profile →</Link>
          </div>
          <LabourDisclaimer />
        </section>

        <section className="mt-10">
          <h2 className="font-poppins text-xl font-semibold text-gray-900">Find labour by city</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {UK_CITIES.map((c) => (
              <li key={c.slug}>
                <Link href={`/labour/${c.slug}`} className={`inline-block rounded-full border px-3 py-1.5 text-sm ${currentCity === c.name ? "border-brandColor bg-brandColor text-white" : "border-gray-200 bg-white text-gray-700 hover:border-brandColor"}`}>
                  Labourers in {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
