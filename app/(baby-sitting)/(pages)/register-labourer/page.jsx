import LabourRegisterForm from "@/app/components/labour/LabourRegisterForm";

export const metadata = {
  title: "Labourer Sign Up | JungleZone Labour",
  description: "Create a free labourer profile on JungleZone. Builders find you by skill, day rate and availability. No work-finding fees.",
};

export default function RegisterLabourerPage() {
  return (
    <main className="bg-gray-50 px-4 pb-16 pt-24 lg:pt-32">
      <div className="mx-auto max-w-3xl">
        <h1 className="font-poppins text-3xl font-bold text-gray-900">List yourself as a labourer — free</h1>
        <p className="mb-6 mt-2 text-gray-600">Builders near you can find you by skill, day rate and availability. Your phone and email stay hidden until you accept a request. No fees for workers.</p>
        <LabourRegisterForm role="labourer" />
      </div>
    </main>
  );
}
