import LabourRegisterForm from "@/app/components/labour/LabourRegisterForm";

export const metadata = {
  title: "Builder Sign Up | JungleZone Labour",
  description: "Register as a builder on JungleZone to find construction labourers near your site.",
};

export default function RegisterBuilderPage() {
  return (
    <main className="bg-gray-50 px-4 pb-16 pt-24 lg:pt-32">
      <div className="mx-auto max-w-3xl">
        <h1 className="font-poppins text-3xl font-bold text-gray-900">Create a builder account</h1>
        <p className="mb-6 mt-2 text-gray-600">Search local labourers by skill, day rate and availability, shortlist them and send contact requests.</p>
        <LabourRegisterForm role="builder" />
      </div>
    </main>
  );
}
