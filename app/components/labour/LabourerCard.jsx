import Link from "next/link";
import { MapPin, Clock, BadgeCheck } from "lucide-react";
import Avatar from "./Avatar";
import { fmtDate, pound } from "./ui";

export default function LabourerCard({ labourer, action = null }) {
  const l = labourer;
  return (
    <article className="flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md sm:p-5">
      <div className="flex items-start gap-3">
        <Avatar src={l.picture} name={l.fullName} size={56} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-poppins text-base font-semibold text-gray-900">
            <Link href={`/labourers/${l._id}`} className="hover:text-brandColor">
              {l.firstName || l.fullName}
            </Link>
          </h3>
          <p className="truncate text-xs font-medium text-brandColor">{l.jobTitle || l.trade || "Tradesperson"}</p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-gray-500">
            <MapPin className="h-3.5 w-3.5" />
            {l.city || "UK"}
            {l.distanceMiles != null && <span>· {l.distanceMiles} mi away</span>}
          </p>
        </div>
        <div className="text-right">
          {l.dayRate != null ? (
            <>
              <p className="font-poppins text-lg font-bold text-gray-900">{pound(l.dayRate)}</p>
              <p className="text-[11px] text-gray-500">per day{l.hourlyRate != null && ` · ${pound(l.hourlyRate)}/hr`}</p>
            </>
          ) : (
            <>
              <p className="font-poppins text-lg font-bold text-gray-900">{pound(l.hourlyRate)}</p>
              <p className="text-[11px] text-gray-500">per hour</p>
            </>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {(l.skills || []).slice(0, 4).map((s) => (
          <span key={s} className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-700">{s}</span>
        ))}
        {(l.skills || []).length > 4 && <span className="px-1 py-1 text-xs text-gray-500">+{l.skills.length - 4}</span>}
      </div>

      <dl className="mt-3 space-y-1 text-xs text-gray-600">
        <div className="flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" />
          {l.experienceYears || 0} yrs experience · travels {l.travelRadiusMiles} mi
        </div>
        <div className="flex items-center gap-1.5">
          <BadgeCheck className="h-3.5 w-3.5" />
          {l.verifiedDocuments?.length
            ? <span className="font-medium text-emerald-700">Verified: {l.verifiedDocuments.join(", ")}</span>
            : l.cscs?.hasCard ? `CSCS: ${l.cscs.cardType || "card"} (self-declared, not verified)` : "No documents verified yet"}
        </div>
        <div>
          {l.availabilityStatus === "unavailable" ? (
            <span className="font-medium text-gray-500">Not available right now</span>
          ) : l.availableFrom && new Date(l.availableFrom) > new Date() ? (
            <span className="font-medium text-amber-700">Available from {fmtDate(l.availableFrom)}</span>
          ) : (
            <span className="font-medium text-emerald-700">Available now</span>
          )}
        </div>
      </dl>

      <div className="mt-auto flex gap-2 pt-4">
        <Link href={`/labourers/${l._id}`} className="flex-1 rounded-lg bg-brandColor px-3 py-2 text-center text-sm font-semibold text-white hover:brightness-95">
          View profile
        </Link>
        {action}
      </div>
    </article>
  );
}
