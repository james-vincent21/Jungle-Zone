import { BUILDER_RESPONSIBILITY, INTRO_DISCLAIMER } from "@/app/lib/labour/constants";

export default function LabourDisclaimer({ compact = false, showBuilderDuty = true, className = "" }) {
  return (
    <div className={`rounded-xl border border-amber-200 bg-amber-50 text-amber-950 ${compact ? "p-3 text-xs" : "p-4 text-sm"} leading-relaxed ${className}`}>
      <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-amber-900">Introduction only</p>
      <p>{INTRO_DISCLAIMER}</p>
      {showBuilderDuty && <p className="mt-1.5 font-medium">{BUILDER_RESPONSIBILITY}</p>}
    </div>
  );
}
