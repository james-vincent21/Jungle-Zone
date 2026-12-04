import { Baby, SprayCan, ChefHat, HardHat } from "lucide-react";

// Single source of truth for every service category on JungleZone.
export const services = [
  {
    slug: "babysitting",
    icon: Baby,
    title: "Babysitting",
    desc: "Babysitters and nannies for childcare in your home, one-off or regular.",
    href: "/babysitters?category=babysitting",
  },
  {
    slug: "cleaning",
    icon: SprayCan,
    title: "Commercial Cleaning",
    desc: "Find independent cleaners for offices, shops, restaurants and other business premises.",
    href: "/cleaning-jobs",
  },
  {
    slug: "cooking",
    icon: ChefHat,
    title: "Cooking",
    desc: "Private chefs, home cooks and caterers for meal prep, dinner parties and events.",
    href: "/babysitters?category=cooking",
  },
];

// Labour (for builders) is a separate section with its own search and
// accounts, so it is only added to navigation menus, not to the homepage
// provider grid that relies on `services` above.
export const labourService = {
  slug: "labour",
  icon: HardHat,
  title: "Labour for Builders",
  desc: "Builders: find local labourers by skill, day rate and availability.",
  href: "/labour",
};

export const menuServices = [...services, labourService];

export const serviceHref = (svc) => svc.href ?? `/#services`;
