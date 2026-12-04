const FIndBabySitterBanner = ({ category = "babysitting" }) => {
  const labels = { babysitting: "Babysitters", cleaning: "Commercial Cleaners", cooking: "Cooks & Chefs" };
  const label = labels[category] || labels.babysitting;
  return (
    <section className="bg-brandColor/10 pt-36 pb-16 px-6 md:px-12 lg:px-24 text-center">
      <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
        Find Local {label}
      </h1>
      <p className="text-base md:text-lg text-gray-600 mb-6 max-w-2xl mx-auto">
        {category === "cleaning"
          ? "Find independent cleaners for offices, shops, restaurants and other business premises. Browse providers or post a job for free during launch."
          : `Enter your UK postcode to discover independent ${label.toLowerCase()} in your area. Browse profiles and connect directly with providers.`}
      </p>
      <div className="max-w-3xl mx-auto p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 text-left leading-relaxed">
        <strong>Platform Notice:</strong> JungleZone is an online introduction
        platform connecting clients with independent service providers.
        JungleZone does not provide services, employ providers, carry out checks
        or verify qualifications. Providers set their own rates; clients and
        providers agree service details and payment directly.
      </div>
      {category === "cleaning" && <a href="/cleaning-jobs" className="mx-auto mt-5 inline-flex rounded-full bg-brandColor px-5 py-3 text-sm font-semibold text-white">Post or browse cleaning jobs</a>}
    </section>
  );
};

export default FIndBabySitterBanner;
