import LabourLanding from "@/app/components/labour/LabourLanding";
import JsonLd from "@/app/components/labour/JsonLd";
import { searchLabourers } from "@/app/lib/labour/search";
import { SITE_URL } from "@/app/lib/labour/constants";

export const dynamic = "force-dynamic";

const FILTER_KEYS = ["location", "radius", "trade", "minExp", "rateType", "minRate", "maxRate", "hours", "availableNow", "date", "page"];

export async function generateMetadata({ searchParams }) {
  const params = await searchParams;
  const filtered = FILTER_KEYS.some((k) => params?.[k]);
  return {
    title: "Find Construction Labourers Near You | Labour for Builders | JungleZone",
    description:
      "Builders: search local construction labourers across the UK by skill, day rate, travel radius and availability. Shortlist and send contact requests. Free listing for labourers.",
    alternates: { canonical: `${SITE_URL}/labour` },
    // Filtered search result pages are not indexed.
    robots: filtered ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: { title: "Find labourers near you | JungleZone", url: `${SITE_URL}/labour`, type: "website" },
  };
}

export default async function LabourPage({ searchParams }) {
  const params = await searchParams;
  let initial = null;
  try {
    initial = await searchLabourers(Object.fromEntries(FILTER_KEYS.filter((k) => params?.[k]).map((k) => [k, params[k]])));
  } catch (err) {
    console.error("[labour page]", err?.message);
  }

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
            { "@type": "ListItem", position: 2, name: "Labour", item: `${SITE_URL}/labour` },
          ],
        }}
      />
      <LabourLanding
        heading="Find construction labourers near your site"
        intro="Search local labourers by skill, day rate, travel radius and availability. Shortlist the ones you like and send a contact request — their details are shared once they accept."
        defaults={{}}
        initial={initial}
      />
    </>
  );
}
