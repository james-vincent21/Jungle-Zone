import ApprovalBanner from "./ApprovalBanner";

export default function DashboardPanel({ title, subtitle, children }) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:py-8">
      <header className="mb-5">
        <h1 className="font-poppins text-2xl font-semibold text-gray-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
      </header>
      <ApprovalBanner />
      {children}
    </div>
  );
}
