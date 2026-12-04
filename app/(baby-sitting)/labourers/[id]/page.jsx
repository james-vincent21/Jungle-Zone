import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, Briefcase, CalendarDays, Clock, MapPin, ShieldCheck, Wallet } from "lucide-react";
import { connectDB } from "@/config/db";
import Labourer from "@/models/labourerSchema";
import { PUBLIC_LABOURER_FIELDS, toPublicLabourer } from "@/app/lib/labour/access";
import { isValidObjectId } from "@/app/lib/labour/search";
import { SITE_URL, WEEK_DAYS, WORKING_HOURS } from "@/app/lib/labour/constants";
import Avatar from "@/app/components/labour/Avatar";
import JsonLd from "@/app/components/labour/JsonLd";
import LabourDisclaimer from "@/app/components/labour/LabourDisclaimer";
import LabourerActions from "@/app/components/labour/LabourerActions";
import { fmtDate, pound } from "@/app/components/labour/ui";

export const dynamic = "force-dynamic";

const getLabourer = async (id) => {
  if (!isValidObjectId(id)) return null;
  await connectDB();
  const doc = await Labourer.findOne({ _id: id, status: "active", isVerified: true, approvalStatus: "approved", profileStatus: { $ne: "deactivated" } }).select(PUBLIC_LABOURER_FIELDS).lean();
  return doc ? toPublicLabourer(doc) : null;
};

export async function generateMetadata({ params }) {
  const { id } = await params;
  const l = await getLabourer(id);
  if (!l) return { title: "Profile not found | JungleZone", robots: { index: false } };
  const skill = l.jobTitle || l.trade || l.skills[0] || "Tradesperson";
  const rate = l.dayRate != null ? `${pound(l.dayRate)}/day` : `${pound(l.hourlyRate)}/hr`;
  return {
    title: `${l.fullName} – ${skill} in ${l.city || "the UK"} | ${rate} | JungleZone`,
    description: `${l.firstName} is a ${skill.toLowerCase()} based in ${l.city || "the UK"} with ${l.experienceYears} years' experience. Skills: ${l.skills.slice(0, 5).join(", ")}. Rate ${rate}.`,
    alternates: { canonical: `${SITE_URL}/labourers/${l._id}` },
  };
}

export default async function LabourerProfilePage({ params }) {
  const { id } = await params;
  const l = await getLabourer(id);
  if (!l) notFound();

  const upcomingOff = (l.unavailableDates || []).slice(0, 8);
  const available =
    l.availabilityStatus === "unavailable"
      ? "Not available right now"
      : l.availableFrom && new Date(l.availableFrom) > new Date()
        ? `Available from ${fmtDate(l.availableFrom)}`
        : "Available now";

  return (
    <main className="bg-gray-50 pb-16 pt-24 lg:pt-32">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "Person",
            name: l.fullName,
            jobTitle: l.jobTitle || l.trade || "Tradesperson",
            knowsAbout: l.skills,
            address: { "@type": "PostalAddress", addressLocality: l.city, addressCountry: "GB" },
            url: `${SITE_URL}/labourers/${l._id}`,
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Labour", item: `${SITE_URL}/labour` },
              ...(l.citySlug ? [{ "@type": "ListItem", position: 2, name: l.city, item: `${SITE_URL}/labour/${l.citySlug}` }] : []),
              { "@type": "ListItem", position: l.citySlug ? 3 : 2, name: l.fullName, item: `${SITE_URL}/labourers/${l._id}` },
            ],
          },
        ]}
      />
      <div className="container">
        <nav aria-label="Breadcrumb" className="mb-4 text-xs text-gray-500">
          <Link href="/labour" className="hover:text-brandColor">Labour</Link>
          {l.citySlug && <> / <Link href={`/labour/${l.citySlug}`} className="hover:text-brandColor">{l.city}</Link></>}
          {" / "}<span className="text-gray-700">{l.fullName}</span>
        </nav>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <Avatar src={l.picture} name={l.fullName} size={96} />
                <div className="flex-1">
                  <h1 className="font-poppins text-2xl font-bold text-gray-900">{l.fullName}</h1>
                  <p className="mt-1 text-sm font-medium text-brandColor">{[l.jobTitle, l.trade].filter(Boolean).join(" · ") || "Tradesperson"}</p>
                  <p className="mt-1 flex items-center gap-1 text-sm text-gray-500"><MapPin className="h-4 w-4" />{l.city} · travels up to {l.travelRadiusMiles} miles</p>
                </div>
                <div className="rounded-xl bg-brandColor/10 px-4 py-3 text-center">
                  {l.dayRate != null && <p className="font-poppins text-2xl font-bold text-gray-900">{pound(l.dayRate)}<span className="text-xs font-normal text-gray-600"> /day</span></p>}
                  {l.hourlyRate != null && <p className={`font-poppins font-bold text-gray-900 ${l.dayRate != null ? "text-base" : "text-2xl"}`}>{pound(l.hourlyRate)}<span className="text-xs font-normal text-gray-600"> /hour</span></p>}
                </div>
              </div>

              <dl className="mt-6 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div className="flex gap-2 rounded-lg bg-gray-50 p-3"><Clock className="h-4 w-4 text-brandColor" /><span><dt className="inline font-medium">Experience: </dt><dd className="inline">{l.experienceYears} years</dd></span></div>
                <div className="flex gap-2 rounded-lg bg-gray-50 p-3"><CalendarDays className="h-4 w-4 text-brandColor" /><span><dt className="inline font-medium">Availability: </dt><dd className="inline">{available}</dd></span></div>
                <div className="flex gap-2 rounded-lg bg-gray-50 p-3"><Wallet className="h-4 w-4 text-brandColor" /><span><dt className="inline font-medium">Works: </dt><dd className="inline">{l.workDays.length ? l.workDays.slice().sort().map((d) => WEEK_DAYS[d]).join(", ") : "Any day"}{l.workingHours.length > 0 && ` · ${l.workingHours.map((h) => Object.fromEntries(WORKING_HOURS)[h]).join(", ")}`}</dd></span></div>
                {l.preferredLocations.length > 0 && (
                  <div className="flex gap-2 rounded-lg bg-gray-50 p-3 sm:col-span-2"><MapPin className="h-4 w-4 text-brandColor" /><span><dt className="inline font-medium">Prefers to work in: </dt><dd className="inline">{l.preferredLocations.join(", ")}</dd></span></div>
                )}
                <div className="flex gap-2 rounded-lg bg-gray-50 p-3">
                  <BadgeCheck className="h-4 w-4 text-brandColor" />
                  <span>
                    <dt className="inline font-medium">CSCS: </dt>
                    <dd className="inline">
                      {l.cscs.hasCard ? `${l.cscs.cardType || "Card held"}${l.cscs.expiryDate ? `, expires ${fmtDate(l.cscs.expiryDate)}` : ""}` : "None declared"}
                      {l.cscs.hasCard && (l.verifiedDocuments.includes("CSCS card")
                        ? <span className="ml-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-800">Verified by JungleZone</span>
                        : <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">Self-declared · not verified</span>)}
                    </dd>
                  </span>
                </div>
              </dl>
              {l.verifiedDocuments.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  {l.verifiedDocuments.map((d) => <span key={d} className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">{d} verified</span>)}
                </div>
              )}
              {upcomingOff.length > 0 && (
                <p className="mt-3 text-xs text-gray-500">Not available on: {upcomingOff.map(fmtDate).join(", ")}</p>
              )}
            </section>

            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="font-poppins text-lg font-semibold text-gray-900">Skills</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {l.skills.map((s) => <li key={s} className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-700">{s}</li>)}
              </ul>
              {l.bio && (
                <>
                  <h2 className="mt-6 font-poppins text-lg font-semibold text-gray-900">About</h2>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-gray-700">{l.bio}</p>
                </>
              )}
            </section>

            {l.experience.length > 0 && (
              <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
                <h2 className="font-poppins text-lg font-semibold text-gray-900">Work experience</h2>
                <ol className="mt-4 space-y-5 border-l-2 border-brandColor/20 pl-5">
                  {l.experience.map((e) => (
                    <li key={e._id} className="relative">
                      <span className="absolute -left-[27px] top-1 grid h-3 w-3 place-items-center rounded-full bg-brandColor" />
                      <p className="flex items-center gap-1.5 font-semibold text-gray-900"><Briefcase className="h-4 w-4 text-gray-400" />{e.jobTitle}</p>
                      <p className="text-sm text-gray-600">{e.company}</p>
                      <p className="text-xs text-gray-500">{fmtDate(e.startDate)} – {e.endDate ? fmtDate(e.endDate) : "Present"}</p>
                      {e.description && <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-gray-700">{e.description}</p>}
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {l.portfolio.length > 0 && (
              <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
                <h2 className="font-poppins text-lg font-semibold text-gray-900">Portfolio</h2>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {l.portfolio.map((p) => (
                    <a key={p._id} href={p.url} target="_blank" rel="noopener noreferrer" className="group overflow-hidden rounded-xl border border-gray-200">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt={p.caption || `Work by ${l.firstName}`} loading="lazy" className="aspect-square w-full object-cover transition group-hover:scale-105" />
                      {p.caption && <p className="truncate p-2 text-xs text-gray-600">{p.caption}</p>}
                    </a>
                  ))}
                </div>
              </section>
            )}

            <LabourDisclaimer />
          </div>

          <aside className="lg:sticky lg:top-28 lg:self-start">
            <LabourerActions labourerId={l._id} firstName={l.firstName} />
          </aside>
        </div>
      </div>
    </main>
  );
}
