import { notFound } from "next/navigation";
import LabourLanding from "@/app/components/labour/LabourLanding";
import JsonLd from "@/app/components/labour/JsonLd";
import { searchLabourers } from "@/app/lib/labour/search";
import { cityNameFromSlug, findCity, SITE_URL, slugify } from "@/app/lib/labour/constants";

export const dynamic = "force-dynamic";

const load = async (slug) => {
  try {
    return await searchLabourers({ city: slug });
  } catch {
    return null;
  }
};

export async function generateMetadata({ params, searchParams }) {
  const { city } = await params;
  const sp = await searchParams;
  const name = cityNameFromSlug(city);
  const result = await load(city);
  const empty = !result?.total;
  const filtered = Object.keys(sp || {}).length > 0;
  return {
    title: `Labourers in ${name} | Hire Local Construction Labour | JungleZone`,
    description: `Find construction labourers in and around ${name}. Compare day rates, skills, experience and availability, then send a contact request. Free for labourers.`,
    alternates: { canonical: `${SITE_URL}/labour/${slugify(city)}` },
    // Do not index empty or filtered result pages.
    robots: empty || filtered ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: { title: `Labourers in ${name} | JungleZone`, url: `${SITE_URL}/labour/${slugify(city)}`, type: "website" },
  };
}

export default async function LabourCityPage({ params }) {
  const { city } = await params;
  if (city !== slugify(city)) notFound();
  const known = findCity(city);
  const result = await load(city);
  if (!known && !result?.total) notFound();

  const name = cityNameFromSlug(city);
  const url = `${SITE_URL}/labour/${city}`;

  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
              { "@type": "ListItem", position: 2, name: "Labour", item: `${SITE_URL}/labour` },
              { "@type": "ListItem", position: 3, name, item: url },
            ],
          },
          ...(result?.labourers?.length
            ? [{
                "@context": "https://schema.org",
                "@type": "ItemList",
                name: `Labourers in ${name}`,
                itemListElement: result.labourers.map((l, i) => ({
                  "@type": "ListItem",
                  position: i + 1,
                  url: `${SITE_URL}/labourers/${l._id}`,
                  name: `${l.fullName} – ${l.skills[0] || "Labourer"}`,
                })),
              }]
            : []),
        ]}
      />
      <LabourLanding
        heading={`Labourers in ${name}`}
        intro={`Find construction labourers who live in or travel to ${name}. Compare skills, day rates and availability, then send a contact request.`}
        defaults={{ location: name }}
        initial={result}
        currentCity={name}
      />
    </>
  );
}
