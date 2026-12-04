"use client";

import React, { useEffect, useRef } from "react";
import { Button, Select } from "antd";
import { FiArrowRight, FiArrowLeft } from "react-icons/fi";
import gsap from "gsap";
import { getProviderCategoryOptions } from "@/app/lib/providerCategoryOptions";

const getDobError = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "Please enter a valid date";
  const ageYears = Math.floor(
    (Date.now() - d.getTime()) / (365.25 * 24 * 60 * 60 * 1000),
  );
  if (ageYears < 18 || ageYears > 100)
    return "You must be between 18 and 100 years old";
  return "";
};

const ProfileDetailsStep = ({ onNext, onBack, formData, updateFormData }) => {
  const sectionRef = useRef(null);
  const categoryOptions = getProviderCategoryOptions(formData.serviceCategory);

  const dobError = getDobError(formData.dateOfBirth);

  const locationError = formData.location && !/^[a-zA-Z\s,]+$/.test(formData.location)
    ? "Location should contain letters only"
    : "";

  const zipError = formData.zipCode && !/^[a-zA-Z0-9\s]+$/.test(formData.zipCode)
    ? "Post code must contain letters and numbers only"
    : "";

  const expError = formData.yearsOfExperience && (!Number.isFinite(Number(formData.yearsOfExperience)) || Number(formData.yearsOfExperience) < 0)
    ? "Experience must be a positive number of years"
    : "";

  const rateError = formData.hourlyRate && (isNaN(Number(formData.hourlyRate)) || Number(formData.hourlyRate) <= 0)
    ? "Hourly rate must be a positive number"
    : "";

  const bioError = formData.description && formData.description.length < 10
    ? "Bio should be at least 10 characters"
    : "";

  const isValid =
    (formData.serviceCategory === "cleaning" || (formData.dateOfBirth && !dobError && formData.gender)) &&
    formData.location && !locationError &&
    formData.zipCode && !zipError &&
    (formData.serviceCategory === "cleaning" || formData.languages?.length > 0) &&
    formData.yearsOfExperience !== "" && !expError &&
    (formData.serviceCategory === "cleaning" || formData.hourlyRate !== "") && !rateError &&
    formData.comfortableWith?.length > 0 &&
    formData.skills?.length > 0 &&
    formData.description && !bioError;

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(".step-fade", {
        y: 24,
        opacity: 0,
        duration: 0.8,
        stagger: 0.08,
        ease: "power3.out",
      });

      gsap.from(".mascot-bounce", {
        scale: 0.9,
        opacity: 0,
        duration: 0.9,
        ease: "back.out(1.7)",
        delay: 0.2,
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="min-h-screen bg-gray-50 px-4 py-4 sm:px-6 sm:py-6"
    >
      <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col">
        {/* ========== content area ========== */}
        <div className="flex flex-1 flex-col justify-between">
          <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center py-8 sm:py-10">
            {/* ========== mascot + question ========== */}
            <div className="step-fade mb-10 flex flex-col items-center justify-center gap-4 sm:mb-12 sm:flex-row sm:items-center sm:gap-6">
              <div className="mascot-bounce flex h-32 w-24 items-center justify-center rounded-full bg-violet-100 text-violet-600 sm:h-36 sm:w-28">
                <span className="text-5xl">👶</span>
              </div>

              <div className="mascot-bounce rounded-full bg-cyan-50 px-8 py-6 text-center shadow-sm sm:px-10 sm:py-8">
                <h3 className="text-xl font-medium text-gray-800 sm:text-2xl">
                  Tell us more about you
                </h3>
              </div>
            </div>

            {/* ========== form ========== */}
            <div className="space-y-7">
              {/* ========== age and gender ========== */}
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div className="step-fade">
                  <label className="mb-2 block text-lg font-semibold text-gray-400">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    max={new Date().toISOString().split("T")[0]}
                    value={formData.dateOfBirth}
                    onChange={(e) =>
                      updateFormData({ dateOfBirth: e.target.value, age: "" })
                    }
                    className="h-14 w-full border-b-2 border-gray-400 bg-transparent text-base text-gray-800 outline-none placeholder:text-gray-400"
                  />
                  {dobError && (
                    <p className="mt-1 text-sm text-red-500 font-poppins">{dobError}</p>
                  )}
                </div>

                <div className="step-fade">
                  <label className="mb-2 block text-lg font-semibold text-gray-400">
                    Gender
                  </label>
                  <Select
                    size="large"
                    placeholder="Select gender"
                    className="w-full"
                    value={formData.gender}
                    onChange={(value) => updateFormData({ gender: value })}
                    options={[
                      { value: "Female", label: "Female" },
                      { value: "Male", label: "Male" },
                      { value: "Other", label: "Other" },
                    ]}
                  />
                </div>
              </div>

              {/* ========== location ========== */}
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div className="step-fade">
                  <label className="mb-2 block text-lg font-semibold text-gray-400">
                    Location
                  </label>
                  <input
                    type="text"
                    placeholder="Enter your location"
                    value={formData.location}
                    onChange={(e) =>
                      updateFormData({ location: e.target.value })
                    }
                    className="h-14 w-full border-b-2 border-gray-400 bg-transparent text-base text-gray-800 outline-none placeholder:text-gray-400"
                  />
                  {locationError && (
                    <p className="mt-1 text-sm text-red-500 font-poppins">{locationError}</p>
                  )}
                </div>

                <div className="step-fade">
                  <label className="mb-2 block text-lg font-semibold text-gray-400">
                    Post Code
                  </label>
                  <input
                    type="text"
                    placeholder="Enter your post code"
                    value={formData.zipCode}
                    onChange={(e) =>
                      updateFormData({ zipCode: e.target.value })
                    }
                    className="h-14 w-full border-b-2 border-gray-400 bg-transparent text-base text-gray-800 outline-none placeholder:text-gray-400"
                  />
                  {zipError && (
                    <p className="mt-1 text-sm text-red-500 font-poppins">{zipError}</p>
                  )}
                </div>
              </div>

              {/* ========== languages ========== */}
              <div className="step-fade">
                <label className="mb-2 block text-lg font-semibold text-gray-400">
                  Languages
                </label>
                <Select
                  mode="multiple"
                  size="large"
                  placeholder="Select languages"
                  className="w-full"
                  value={formData.languages}
                  onChange={(value) => updateFormData({ languages: value })}
                  options={[
                    { value: "English", label: "English" },
                    { value: "Bangla", label: "Bangla" },
                    { value: "Hindi", label: "Hindi" },
                    { value: "Arabic", label: "Arabic" },
                  ]}
                />
              </div>

              {formData.serviceCategory === "cleaning" && <div className="step-fade grid grid-cols-1 gap-6 sm:grid-cols-2">
                <label className="block text-sm font-semibold text-gray-600">Business or trading name (optional)
                  <input value={formData.companyName || ""} onChange={(event) => updateFormData({ companyName: event.target.value })} maxLength={120} placeholder="Use your name if you trade as a sole trader" className="mt-2 h-12 w-full rounded-lg border border-gray-300 bg-white px-3 font-normal text-gray-800" />
                </label>
                <label className="block text-sm font-semibold text-gray-600">Team size (optional)
                  <input type="number" min="1" max="500" value={formData.teamSize || ""} onChange={(event) => updateFormData({ teamSize: event.target.value })} placeholder="Number of cleaners" className="mt-2 h-12 w-full rounded-lg border border-gray-300 bg-white px-3 font-normal text-gray-800" />
                </label>
                <label className="block text-sm font-semibold text-gray-600">Service radius in miles (optional)
                  <input type="number" min="0" max="200" value={formData.serviceRadiusMiles || ""} onChange={(event) => updateFormData({ serviceRadiusMiles: event.target.value })} placeholder="Miles from your postcode" className="mt-2 h-12 w-full rounded-lg border border-gray-300 bg-white px-3 font-normal text-gray-800" />
                </label>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-semibold text-gray-600">
                    Past work photos & project samples (optional)
                  </label>
                  <p className="mt-1 text-xs text-gray-500">
                    Upload photos of past cleaning work, commercial premises, or before/after examples.
                  </p>
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      updateFormData({ workPhotos: [...(formData.workPhotos || []), ...files].slice(0, 8) });
                    }}
                    className="mt-2 block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer"
                  />
                  {formData.workPhotos && formData.workPhotos.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {formData.workPhotos.map((file, idx) => (
                        <div key={idx} className="relative inline-flex items-center gap-1 bg-gray-100 rounded-lg px-2.5 py-1 text-xs text-gray-700">
                          <span>{file.name || `Photo ${idx + 1}`}</span>
                          <button
                            type="button"
                            onClick={() => {
                              const updated = formData.workPhotos.filter((_, i) => i !== idx);
                              updateFormData({ workPhotos: updated });
                            }}
                            className="ml-1 text-red-500 hover:text-red-700 font-bold"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>}

              {/* ========== years of experience ========== */}
              <div className="step-fade">
                <label className="mb-2 block text-lg font-semibold text-gray-400">
                  Years of experience
                </label>
                  <input
                    type="text"
                    placeholder="Enter your experience"
                    value={formData.yearsOfExperience}
                    onChange={(e) =>
                      updateFormData({ yearsOfExperience: e.target.value })
                    }
                    className="h-14 w-full border-b-2 border-gray-400 bg-transparent text-base text-gray-800 outline-none placeholder:text-gray-400"
                  />
                  {expError && (
                    <p className="mt-1 text-sm text-red-500 font-poppins">{expError}</p>
                  )}
              </div>

              {/* ========== provider hourly rate ========== */}
              <div className="step-fade">
                <label className="mb-2 block text-lg font-semibold text-gray-400">
                  {formData.serviceCategory === "cleaning" ? "Hourly rate (optional)" : "Your hourly rate"}
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder={formData.serviceCategory === "cleaning" ? "Leave blank for quote on request" : "Set your hourly service rate"}
                  value={formData.hourlyRate}
                  onChange={(e) => updateFormData({ hourlyRate: e.target.value })}
                  className="h-14 w-full border-b-2 border-gray-400 bg-transparent text-base text-gray-800 outline-none placeholder:text-gray-400"
                />
                <p className="mt-1 text-xs text-gray-500">You set this rate; customers arrange payment with you directly.</p>
                {rateError && <p className="mt-1 text-sm text-red-500 font-poppins">{rateError}</p>}
              </div>

              {/* ========== service comfort ========== */}
              <div className="step-fade">
                <label className="mb-2 block text-lg font-semibold text-gray-400">
                  {categoryOptions.comfortableWithLabel}
                </label>
                <Select
                  mode="multiple"
                  size="large"
                  placeholder={categoryOptions.comfortableWithPlaceholder}
                  className="w-full"
                  value={formData.comfortableWith}
                  onChange={(value) =>
                    updateFormData({ comfortableWith: value })
                  }
                  options={categoryOptions.comfortableWith.map((item) => ({ value: item, label: item }))}
                />
              </div>

              {/* ========== skills ========== */}
              <div className="step-fade">
                <label className="mb-2 block text-lg font-semibold text-gray-400">
                  Skills
                </label>
                <Select
                  mode="multiple"
                  size="large"
                  placeholder="Select your skills"
                  className="w-full"
                  value={formData.skills}
                  onChange={(value) => updateFormData({ skills: value })}
                  options={categoryOptions.skills.map((item) => ({ value: item, label: item }))}
                />
              </div>

              {/* ========== preferences ========== */}
              <div className="step-fade">
                <label className="mb-2 block text-lg font-semibold text-gray-400">
                  Preferences (optional)
                </label>
                <Select
                  mode="multiple"
                  size="large"
                  placeholder="Select your preferences"
                  className="w-full"
                  value={formData.preferences}
                  onChange={(value) => updateFormData({ preferences: value })}
                  options={categoryOptions.preferences.map((item) => ({ value: item, label: item }))}
                />
              </div>

              <p className="step-fade text-xs text-gray-500">
                {formData.serviceCategory === "cleaning"
                  ? "To continue, complete your location, postcode, experience, at least one service type, at least one skill, and a bio of 10 or more characters. Rates, languages, availability, and preferences may be left blank where not relevant."
                  : "To continue, complete your date of birth, gender, location, postcode, languages, experience, hourly rate, at least one “comfortable with” option, at least one skill, and a bio of 10 or more characters. Preferences are optional."}
              </p>

              {/* ========== bio ========== */}
              <div className="step-fade">
                <label className="mb-2 block text-lg font-semibold text-gray-400">
                  Short bio
                </label>
                <textarea
                  rows={4}
                  placeholder="Write a short introduction about yourself"
                  value={formData.description}
                  onChange={(e) =>
                    updateFormData({ description: e.target.value })
                  }
                  className="w-full resize-none border-b-2 border-gray-400 bg-transparent py-3 text-base text-gray-800 outline-none placeholder:text-gray-400"
                />
                {bioError && (
                  <p className="mt-1 text-sm text-red-500 font-poppins">{bioError}</p>
                )}
              </div>

              {/* ========== helper text ========== */}
              <div className="step-fade">
                <p className="text-sm text-gray-500 sm:text-base">
                  Add clear and honest details so clients can understand your
                  experience, work types, and preferences.
                </p>
              </div>
            </div>
          </div>

          {/* ========== bottom action bar ========== */}
          <div className="step-fade sticky bottom-0 mt-8 bg-white px-4 py-4 sm:px-6">
            <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-4">
              {/* ========== back button ========== */}
              <button
                onClick={onBack}
                className="flex items-center gap-2 rounded py-2 px-6 hover:bg-brandColor hover:text-white duration-200 cursor-pointer disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500"
              >
                <FiArrowLeft />
                Back
              </button>

              {/* ========== next button ========== */}
              <button
                onClick={onNext}
                disabled={!isValid}
                className="flex items-center gap-2 rounded py-2 px-6 hover:bg-brandColor hover:text-white duration-200 cursor-pointer disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500"
              >
                Next
                <FiArrowRight />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ProfileDetailsStep;
