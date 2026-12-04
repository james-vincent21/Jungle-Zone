import {
  Activity,
  BadgeCheck,
  BellRing,
  HardHat,
  BookOpenText,
  CreditCard,
  LayoutDashboard,
  Users,
  UserRoundCog,
  UserRoundPlus,
  WalletCards,
} from "lucide-react";

const ICONS = {
  Overview: LayoutDashboard,
  Blogs: BookOpenText,
  Parents: Users,
  Providers: UserRoundCog,
  Approvals: BadgeCheck,
  Pending: BellRing,
  Labour: HardHat,
  "Subscription Plans": WalletCards,
  Pricing: WalletCards,
  Payments: CreditCard,
  Reports: Activity,
  "Add Admin": UserRoundPlus,
  Admins: UserRoundCog,
  Activity,
};

const AdminSidebarButton = ({ label, active, onClick, badge = 0 }) => {
  const Icon = ICONS[label] || LayoutDashboard;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`group flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13px] font-medium transition-colors ${
        active
          ? "bg-emerald-50 text-emerald-800 shadow-sm shadow-emerald-950/5"
          : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
      }`}
    >
      <Icon size={17} strokeWidth={active ? 2.2 : 1.8} className={active ? "text-emerald-700" : "text-slate-400 group-hover:text-slate-600"} />
      <span className="flex-1">{label}</span>
      {badge > 0 ? (
        <span
          aria-label={`${badge} pending`}
          className="min-w-[22px] rounded-full bg-red-600 px-1.5 py-0.5 text-center text-[11px] font-bold leading-4 text-white shadow-sm shadow-red-900/20"
        >
          {badge > 99 ? "99+" : badge}
        </span>
      ) : (
        active && <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
      )}
    </button>
  );
};

export default AdminSidebarButton;
