"use client";

import { Images, Inbox, MessageSquare, Settings, User } from "lucide-react";
import WorkMedia from "@/app/components/labour/WorkMedia";
import MessagesApp from "@/app/components/messages/MessagesApp";
import DashboardLayout from "@/app/components/DashboardLayout";
import DashboardPanel from "@/app/components/labour/DashboardPanel";
import RequestsList from "@/app/components/labour/RequestsList";
import ProfileEditor from "@/app/components/labour/ProfileEditor";
import AccountSettings from "@/app/components/labour/AccountSettings";

export default function LabourerDashboardPage() {
  const items = [
    { key: "messages", icon: MessageSquare, label: "Messages", component: <div className="p-3 sm:p-5"><MessagesApp embedded /></div> },
    { key: "requests", icon: Inbox, label: "Requests", component: <DashboardPanel title="Contact requests" subtitle="Builders who want to contact you. Your details stay hidden until you accept."><RequestsList role="labourer" /></DashboardPanel> },
    { key: "profile", icon: User, label: "Profile & availability", component: <DashboardPanel title="Profile & availability" subtitle="Keep your day rate and availability up to date so builders can find you."><ProfileEditor role="labourer" /></DashboardPanel> },
    { key: "media", icon: Images, label: "Portfolio & documents", component: <DashboardPanel title="Portfolio & documents" subtitle="Show your work and get documents verified by JungleZone."><WorkMedia /></DashboardPanel> },
    { key: "account", icon: Settings, label: "Account", component: <DashboardPanel title="Account"><AccountSettings role="labourer" /></DashboardPanel> },
  ];
  return <DashboardLayout items={items} title="Labourer Dashboard" />;
}
