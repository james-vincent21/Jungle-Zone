"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/app/context/AuthContext";
import { normalizeRole } from "@/app/lib/roleUtils";
import { offersCategory } from "@/app/lib/providerServices";
import { toast } from "sonner";
import { CLEANING_SERVICE_TYPES as serviceTypes, CLEANING_FREQUENCIES as frequencies, PROPERTY_TYPES, BEDROOM_OPTIONS, labelFor } from "@/app/lib/cleaningOptions";

const initialForm = { serviceType: "regular-home", customServiceType: "", postcode: "", propertyType: "", bedrooms: "", frequency: "one-off", startDate: "", budget: "", description: "" };

export default function CleaningJobsPage() {
  const { isLoggedIn, user } = useAuth();
  const router = useRouter();
  const [jobs, setJobs] = useState([]);
  const [postcode, setPostcode] = useState("");
  const [form, setForm] = useState(initialForm);
  const [reply, setReply] = useState({});
  const [reviews, setReviews] = useState({});
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const canReplyToJobs = normalizeRole(user?.role) === "babysitter" && offersCategory(user?.fullData, "cleaning");
  const canPostJobs = !isLoggedIn || normalizeRole(user?.role) === "parent";

  const loadJobs = useCallback(async (code = "") => {
    setLoading(true);
    try {
      const query = code.trim() ? `?postcode=${encodeURIComponent(code.trim())}` : "";
      const response = await fetch(`/api/cleaning/jobs${query}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load cleaning jobs");
      setJobs(result.data || []);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadJobs(); }, [loadJobs, isLoggedIn, user?.role, user?.email]);

  const updateForm = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));

  const submitJob = async (event) => {
    event.preventDefault();
    if (!isLoggedIn) {
      router.push(`/login?redirect=${encodeURIComponent("/cleaning-jobs")}`);
      return;
    }
    if (normalizeRole(user?.role) !== "parent") {
      toast.error("Only client accounts can post cleaning jobs");
      return;
    }
    setPosting(true);
    try {
      const response = await fetch("/api/cleaning/jobs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not post your job");
      toast.success(`Job posted. ${result.job.notificationsSent} local cleaner${result.job.notificationsSent === 1 ? "" : "s"} notified.`);
      setForm(initialForm);
      await loadJobs(postcode);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setPosting(false);
    }
  };

  const submitReply = async (jobId) => {
    if (!isLoggedIn) {
      router.push(`/login?redirect=${encodeURIComponent("/cleaning-jobs")}`);
      return;
    }
    try {
      const response = await fetch(`/api/cleaning/jobs/${jobId}/responses`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(reply[jobId] || {}) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not send your reply");
      toast.success(result.message);
      setReply((previous) => ({ ...previous, [jobId]: { message: "", quote: "" } }));
      await loadJobs(postcode);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const toggleShortlist = async (jobId, responseId, shortlisted) => {
    try {
      const response = await fetch(`/api/cleaning/jobs/${jobId}/responses`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ responseId, shortlisted: !shortlisted }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update shortlist");
      toast.success(result.message);
      await loadJobs(postcode);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const closeJob = async (jobId) => {
    try {
      const response = await fetch(`/api/cleaning/jobs/${jobId}/responses`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "closed" }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not close job");
      toast.success(result.message);
      await loadJobs(postcode);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const submitReview = async (jobId, providerId) => {
    try {
      const formValue = reviews[providerId] || {};
      const response = await fetch(`/api/cleaning/jobs/${jobId}/reviews`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ providerId, rating: formValue.rating, review: formValue.review }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save review");
      toast.success(result.message);
      await loadJobs(postcode);
    } catch (error) {
      toast.error(error.message);
    }
  };

  return (
    <>
      <main className="min-h-screen bg-[#f7faf5] pb-16 pt-28">
        <section className="container">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_390px]">
            <div>
              <div className="mb-7 rounded-3xl bg-[#174c31] px-7 py-10 text-white sm:px-10">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-200">Home cleaning</p>
                <h1 className="mt-3 max-w-2xl font-poppins text-3xl font-semibold sm:text-4xl">Find the right cleaner for your home</h1>
                <p className="mt-4 max-w-2xl leading-7 text-white/80">Post a cleaning job or browse independent local providers. Discuss the work and payment directly with the provider you choose.</p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href="/babysitters?category=cleaning" className="inline-flex rounded-full bg-white px-5 py-3 text-sm font-semibold text-[#174c31]">Browse cleaner profiles</Link>
                  <Link href="/register-babysitter?category=cleaning" className="inline-flex rounded-full border border-white/50 px-5 py-3 text-sm font-semibold text-white">Join as a cleaner</Link>
                </div>
              </div>

              <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 sm:flex-row sm:items-center">
                <label htmlFor="job-postcode" className="sr-only">Filter jobs by postcode</label>
                <input id="job-postcode" value={postcode} onChange={(event) => setPostcode(event.target.value)} placeholder="Filter jobs by postcode" className="min-h-12 flex-1 rounded-xl border border-gray-200 px-4 outline-none focus:border-brandColor" />
                <button onClick={() => loadJobs(postcode)} className="min-h-12 rounded-xl bg-brandColor px-5 font-semibold text-white">Search jobs</button>
                {postcode && <button onClick={() => { setPostcode(""); loadJobs(""); }} className="min-h-12 rounded-xl bg-gray-100 px-5 font-semibold text-gray-700">Clear</button>}
              </div>

              <div className="space-y-4">
                {loading ? <p className="rounded-2xl bg-white p-6 text-gray-500">Loading cleaning jobs…</p> : jobs.length ? jobs.map((job) => (
                  <article key={job._id} className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-brandColor">{(job.serviceType === "other" && job.customServiceType) || labelFor(serviceTypes, job.serviceType) || "Cleaning job"}</p>
                        <h2 className="mt-1 text-xl font-semibold text-gray-900">{job.postcode} <span className="font-normal text-gray-500">· {labelFor(frequencies, job.frequency)}</span></h2>
                      </div>
                      <div className="text-right text-sm text-gray-500">
                        <p>{job.budget ? `Budget up to £${job.budget}` : "Budget: quote requested"}</p>
                        <p>{job.responseCount} response{job.responseCount === 1 ? "" : "s"}</p>
                      </div>
                    </div>
                    {job.propertyType ? <p className="mt-3 text-sm text-gray-600">Property: {labelFor(PROPERTY_TYPES, job.propertyType)}{job.bedrooms && ` · ${labelFor(BEDROOM_OPTIONS, job.bedrooms)}`}</p> : job.premisesSize && <p className="mt-3 text-sm text-gray-600">Size: {job.premisesSize}</p>}
                    {job.startDate && <p className="mt-1 text-sm text-gray-600">Preferred start: {new Date(job.startDate).toLocaleDateString("en-GB")}</p>}
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-gray-700">{job.description}</p>

                    {job.isOwner && job.responses?.length > 0 && <div className="mt-5 border-t border-gray-100 pt-4">
                      <h3 className="font-semibold text-gray-900">Provider replies</h3>
                      <div className="mt-3 space-y-3">{job.responses.map((response) => <div key={response._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gray-50 p-4">
                        <div><Link href={`/babysitters/${response.provider?._id}`} className="font-semibold text-brandColor hover:underline">{response.provider?.companyName || response.provider?.fullName || "Cleaning provider"}</Link><p className="mt-1 text-sm text-gray-600">{response.message}</p>{response.quote != null && <p className="mt-1 text-sm font-medium">Indicative quote: £{response.quote}</p>}</div>
                        {job.status !== "closed" && <button onClick={() => toggleShortlist(job._id, response._id, response.shortlisted)} className={`rounded-full px-4 py-2 text-sm font-semibold ${response.shortlisted ? "bg-emerald-100 text-emerald-800" : "bg-white text-gray-700 ring-1 ring-gray-300"}`}>{response.shortlisted ? "Shortlisted" : "Shortlist"}</button>}
                        {job.status === "closed" && response.shortlisted && <div className="grid w-full gap-2 border-t border-gray-200 pt-3 sm:grid-cols-[120px_1fr_auto]">
                          <select aria-label="Rating" value={reviews[response.provider?._id]?.rating || ""} onChange={(event) => setReviews((previous) => ({ ...previous, [response.provider?._id]: { ...previous[response.provider?._id], rating: event.target.value } }))} className="rounded-lg border border-gray-200 px-3"><option value="">Rating</option>{[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} / 5</option>)}</select>
                          <input value={reviews[response.provider?._id]?.review || ""} onChange={(event) => setReviews((previous) => ({ ...previous, [response.provider?._id]: { ...previous[response.provider?._id], review: event.target.value } }))} placeholder="Write a short review after the job" className="rounded-lg border border-gray-200 px-3" />
                          <button onClick={() => submitReview(job._id, response.provider?._id)} className="rounded-lg bg-brandColor px-4 py-2 text-sm font-semibold text-white">Save review</button>
                        </div>}
                      </div>)}</div>
                    </div>}

                    {job.isOwner && job.status !== "closed" && job.responses?.some((response) => response.shortlisted) && <button onClick={() => closeJob(job._id)} className="mt-4 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">Mark job complete</button>}

                    {!job.isOwner && job.status !== "closed" && canReplyToJobs && <div className="mt-5 grid gap-3 border-t border-gray-100 pt-4 sm:grid-cols-[1fr_150px_auto]">
                      <input value={reply[job._id]?.message || ""} onChange={(event) => setReply((previous) => ({ ...previous, [job._id]: { ...previous[job._id], message: event.target.value } }))} placeholder="Introduce your service and experience" className="min-h-11 rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brandColor" />
                      <input type="number" min="0" max="100000" value={reply[job._id]?.quote || ""} onChange={(event) => setReply((previous) => ({ ...previous, [job._id]: { ...previous[job._id], quote: event.target.value } }))} placeholder="Quote (£, optional)" className="min-h-11 rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-brandColor" />
                      <button onClick={() => submitReply(job._id)} className="min-h-11 rounded-xl bg-brandColor px-4 text-sm font-semibold text-white">Send interest</button>
                    </div>}
                    {!job.isOwner && job.status !== "closed" && !isLoggedIn && <p className="mt-5 border-t border-gray-100 pt-4 text-sm text-gray-500">Sign in with an approved cleaning provider account to send a message and quote.</p>}
                  </article>
                )) : <p className="rounded-2xl bg-white p-6 text-gray-600">No open jobs found in this area yet. Try another postcode or post your job.</p>}
              </div>
            </div>

            <aside className="h-fit rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 lg:sticky lg:top-24">
              <p className="text-sm font-semibold uppercase tracking-wide text-brandColor">For clients</p>
              <h2 className="mt-1 text-2xl font-semibold text-gray-900">Post a cleaning job</h2>
              <p className="mt-2 text-sm leading-6 text-gray-600">Local approved cleaning providers can reply with a message and optional quote. Posting is free during launch.</p>
              <form onSubmit={submitJob} className="mt-5 space-y-3">
                <label className="block text-sm font-medium text-gray-700">Type of cleaning<select value={form.serviceType} onChange={(event) => updateForm("serviceType", event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-gray-200 px-3">{serviceTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                {form.serviceType === "other" && <input value={form.customServiceType} onChange={(event) => updateForm("customServiceType", event.target.value)} placeholder="Describe the cleaning service" className="min-h-11 w-full rounded-xl border border-gray-200 px-3" required />}
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-sm font-medium text-gray-700">Property type<select value={form.propertyType} onChange={(event) => updateForm("propertyType", event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-gray-200 px-3" required><option value="" disabled>Select</option>{PROPERTY_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                  <label className="block text-sm font-medium text-gray-700">Bedrooms<select value={form.bedrooms} onChange={(event) => updateForm("bedrooms", event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-gray-200 px-3" required><option value="" disabled>Select</option>{BEDROOM_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                </div>
                <label className="block text-sm font-medium text-gray-700">Postcode<input value={form.postcode} onChange={(event) => updateForm("postcode", event.target.value)} placeholder="e.g. E14 7FU" className="mt-1 min-h-11 w-full rounded-xl border border-gray-200 px-3" required /></label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-sm font-medium text-gray-700">Frequency<select value={form.frequency} onChange={(event) => updateForm("frequency", event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-gray-200 px-3">{frequencies.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                  <label className="block text-sm font-medium text-gray-700">Budget (£)<input type="number" min="0" max="100000" value={form.budget} onChange={(event) => updateForm("budget", event.target.value)} placeholder="Optional" className="mt-1 min-h-11 w-full rounded-xl border border-gray-200 px-3" /></label>
                </div>
                <label className="block text-sm font-medium text-gray-700">Preferred start date<input type="date" value={form.startDate} onChange={(event) => updateForm("startDate", event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-gray-200 px-3" /></label>
                <label className="block text-sm font-medium text-gray-700">Job details<textarea minLength={20} maxLength={3000} required value={form.description} onChange={(event) => updateForm("description", event.target.value)} placeholder="Describe the rooms to clean, bathrooms, pets, approximate schedule and any requirements." rows={4} className="mt-1 w-full rounded-xl border border-gray-200 p-3" /></label>
                <p className="text-xs leading-5 text-gray-500">Your job description is visible to visitors. Do not include private contact details. You will arrange final details and payment directly with your chosen provider.</p>
                {!isLoggedIn && <p className="text-sm text-gray-500">Need an account? <Link href="/register-parent" className="font-semibold text-brandColor underline">Create a free client account</Link> to post a job.</p>}
                {isLoggedIn && !canPostJobs && <p className="text-sm text-gray-500">Job posts are available to client accounts.</p>}
                <button disabled={posting || !canPostJobs} className="min-h-12 w-full rounded-xl bg-brandColor px-5 font-semibold text-white disabled:opacity-60">{posting ? "Posting…" : "Post job free"}</button>
              </form>
              <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
                <h3 className="font-semibold">Before hiring</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  <li>Ask the provider to show relevant public liability insurance documents; JungleZone does not verify profile statements.</li>
                  <li>Confirm the work scope, schedule, access arrangements and final quote directly.</li>
                  <li>Agree payment directly with the provider. JungleZone does not collect payment for cleaning work.</li>
                </ul>
              </div>
            </aside>
          </div>
        </section>
      </main>
    </>
  );
}
