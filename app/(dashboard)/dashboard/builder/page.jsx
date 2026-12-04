"use client";

import { Suspense } from "react";
import { Heart, Inbox, MessageSquare, Search, Settings, User } from "lucide-react";
import MessagesApp from "@/app/components/messages/MessagesApp";
import DashboardLayout from "@/app/components/DashboardLayout";
import DashboardPanel from "@/app/components/labour/DashboardPanel";
import LabourSearch from "@/app/components/labour/LabourSearch";
import BuilderShortlist from "@/app/components/labour/BuilderShortlist";
import RequestsList from "@/app/components/labour/RequestsList";
import ProfileEditor from "@/app/components/labour/ProfileEditor";
import AccountSettings from "@/app/components/labour/AccountSettings";

export default function BuilderDashboardPage() {
  const items = [
    {
      key: "search",
      icon: Search,
      label: "Find labour",
      component: (
        <DashboardPanel title="Find labourers" subtitle="Filter by location, skill, day rate and date.">
          <Suspense fallback={null}><LabourSearch syncUrl={false} /></Suspense>
        </DashboardPanel>
      ),
    },
    { key: "messages", icon: MessageSquare, label: "Messages", component: <div className="p-3 sm:p-5"><MessagesApp embedded /></div> },
    { key: "shortlist", icon: Heart, label: "Shortlist", component: <DashboardPanel title="Shortlist" subtitle="Labourers you saved. Open a profile to send a contact request."><BuilderShortlist /></DashboardPanel> },
    { key: "requests", icon: Inbox, label: "Requests", component: <DashboardPanel title="Contact requests" subtitle="Contact details appear here once a labourer accepts."><RequestsList role="builder" /></DashboardPanel> },
    { key: "profile", icon: User, label: "Profile", component: <DashboardPanel title="Your profile"><ProfileEditor role="builder" /></DashboardPanel> },
    { key: "account", icon: Settings, label: "Account", component: <DashboardPanel title="Account"><AccountSettings role="builder" /></DashboardPanel> },
  ];
  return <DashboardLayout items={items} title="Builder Dashboard" />;
}
