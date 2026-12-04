"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import MessageWorkersModal from "@/app/components/messages/MessageWorkersModal";
import { Flag, Heart, Mail, MessageSquare, Phone, Send } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/app/context/AuthContext";
import { normalizeRole } from "@/app/lib/roleUtils";
import { REPORT_REASONS } from "@/app/lib/labour/constants";
import { btnOutline, btnPrimary, cardClass, fmtDate, inputClass, labelClass, todayIso } from "./ui";

export default function LabourerActions({ labourerId, firstName }) {
  const { user, isLoggedIn } = useAuth();
  const role = normalizeRole(user?.role);
  const [viewer, setViewer] = useState(null);
  const [form, setForm] = useState({ message: "", workDate: "", sitePostcode: "" });
  const [sending, setSending] = useState(false);
  const [needsSub, setNeedsSub] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [report, setReport] = useState({ reason: REPORT_REASONS[0], details: "" });
  const [messageOpen, setMessageOpen] = useState(false);
  const canMessage = ["builder", "parent"].includes(role);

  const load = useCallback(async () => {
    const res = await fetch(`/api/labour/labourers/${labourerId}`);
    if (res.ok) setViewer((await res.json()).viewer);
  }, [labourerId]);

  useEffect(() => { load(); }, [load, isLoggedIn]);

  const loginHref = `/login?redirect=${encodeURIComponent(`/labourers/${labourerId}`)}`;

  const toggleShortlist = async () => {
    const res = await fetch("/api/labour/shortlist", {
      method: viewer?.shortlisted ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ labourerId }),
    });
    const data = await res.json();
    if (!res.ok) return toast.error(data.message);
    toast.success(data.message);
    load();
  };

  const sendRequest = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/labour/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ labourerId, ...form }),
      });
      const data = await res.json();
      if (res.status === 402) setNeedsSub(true);
      if (!res.ok) throw new Error(data.message);
      toast.success(data.message);
      setForm({ message: "", workDate: "", sitePostcode: "" });
      load();
    } catch (err) {
      toast.error(err.message || "Could not send the request");
    } finally {
      setSending(false);
    }
  };

  const sendReport = async (e) => {
    e.preventDefault();
    const res = await fetch(`/api/labour/labourers/${labourerId}/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(report),
    });
    const data = await res.json();
    if (!res.ok) return toast.error(data.message);
    toast.success(data.message);
    setReportOpen(false);
    setReport({ reason: REPORT_REASONS[0], details: "" });
  };

  const status = viewer?.request?.status;

  let contactBox;
  if (!isLoggedIn) {
    contactBox = (
      <>
        <p className="text-sm text-gray-600">Builders can send a contact request. {firstName}&apos;s phone and email are shown only after they accept.</p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Link href={loginHref} className={btnPrimary}>Log in as builder</Link>
          <Link href="/register-builder" className={btnOutline}>Create builder account</Link>
        </div>
      </>
    );
  } else if (role !== "builder") {
    contactBox = <p className="text-sm text-gray-600">Only builder accounts can send contact requests to labourers.</p>;
  } else if (status === "accepted" && viewer?.contact) {
    contactBox = (
      <div className="space-y-2">
        <p className="text-sm font-medium text-emerald-700">{firstName} accepted your request.</p>
        <a href={`tel:${viewer.contact.phone}`} className="flex items-center gap-2 rounded-lg bg-gray-50 p-3 text-sm font-medium text-gray-900"><Phone className="h-4 w-4 text-brandColor" />{viewer.contact.phone}</a>
        <a href={`mailto:${viewer.contact.email}`} className="flex items-center gap-2 rounded-lg bg-gray-50 p-3 text-sm font-medium text-gray-900 break-all"><Mail className="h-4 w-4 text-brandColor" />{viewer.contact.email}</a>
        <p className="text-xs text-gray-500">Check right to work, insurance and CSCS card yourself before work starts.</p>
      </div>
    );
  } else if (status === "pending") {
    contactBox = <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Request sent on {fmtDate(viewer.request.createdAt)}. You&apos;ll get an email when {firstName} replies.</p>;
  } else {
    contactBox = (
      <form onSubmit={sendRequest} className="space-y-3">
        {status === "declined" && <p className="rounded-lg bg-gray-50 p-3 text-xs text-gray-600">Your last request was declined. You can send a new one if the work has changed.</p>}
        <div>
          <label className={labelClass}>Message (optional)</label>
          <textarea rows={3} maxLength={1000} className={inputClass} placeholder="Type of work, hours, site details…" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Work date</label>
            <input type="date" min={todayIso()} className={inputClass} value={form.workDate} onChange={(e) => setForm({ ...form, workDate: e.target.value })} />
          </div>
          <div>
            <label className={labelClass}>Site postcode</label>
            <input className={inputClass} maxLength={8} value={form.sitePostcode} onChange={(e) => setForm({ ...form, sitePostcode: e.target.value })} />
          </div>
        </div>
        {needsSub && <p className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">A builder subscription is needed to send contact requests. Please contact JungleZone to activate it.</p>}
        <button disabled={sending} className={`${btnPrimary} w-full`}><Send className="h-4 w-4" />{sending ? "Sending…" : "Send contact request"}</button>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      <div className={cardClass}>
        <h2 className="font-poppins text-lg font-semibold text-gray-900">Message {firstName}</h2>
        <p className="mt-1 text-sm text-gray-600">Ask about availability, discuss the work or offer a job. Phone and email stay private.</p>
        {!isLoggedIn ? (
          <Link href={loginHref} className={`${btnPrimary} mt-4 w-full`}><MessageSquare className="h-4 w-4" />Log in to send a message</Link>
        ) : canMessage ? (
          <button onClick={() => setMessageOpen(true)} className={`${btnPrimary} mt-4 w-full`}><MessageSquare className="h-4 w-4" />Send message</button>
        ) : (
          <p className="mt-3 text-sm text-gray-500">Employer and customer accounts can message workers.</p>
        )}
      </div>

      <div className={cardClass}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-poppins text-lg font-semibold text-gray-900">Request contact details</h2>
          {role === "builder" && (
            <button onClick={toggleShortlist} className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${viewer?.shortlisted ? "border-rose-200 bg-rose-50 text-rose-600" : "border-gray-300 text-gray-600"}`}>
              <Heart className={`h-3.5 w-3.5 ${viewer?.shortlisted ? "fill-current" : ""}`} />
              {viewer?.shortlisted ? "Shortlisted" : "Shortlist"}
            </button>
          )}
        </div>
        {contactBox}
      </div>

      <div className="text-right">
        {isLoggedIn ? (
          <button onClick={() => setReportOpen(true)} className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-rose-600">
            <Flag className="h-3.5 w-3.5" /> Report this profile
          </button>
        ) : (
          <Link href={loginHref} className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-rose-600"><Flag className="h-3.5 w-3.5" /> Log in to report this profile</Link>
        )}
      </div>

      {messageOpen && <MessageWorkersModal recipients={[{ _id: labourerId, name: firstName }]} onClose={() => setMessageOpen(false)} />}

      {reportOpen && (
        <div className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal="true">
          <form onSubmit={sendReport} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="font-poppins text-lg font-semibold">Report profile</h3>
            <div>
              <label className={labelClass}>Reason</label>
              <select className={inputClass} value={report.reason} onChange={(e) => setReport({ ...report, reason: e.target.value })}>
                {REPORT_REASONS.map((r) => <option key={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Details</label>
              <textarea rows={4} maxLength={2000} className={inputClass} value={report.details} onChange={(e) => setReport({ ...report, details: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReportOpen(false)} className={btnOutline}>Cancel</button>
              <button className="rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white">Send report</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
