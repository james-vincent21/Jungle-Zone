import MessagesApp from "@/app/components/messages/MessagesApp";

export const metadata = {
  title: "Messages | JungleZone",
  robots: { index: false, follow: false },
};

export default async function MessagesPage({ searchParams }) {
  const { c } = await searchParams;
  return (
    <main className="bg-gray-50 px-3 pb-6 pt-20 sm:px-4 lg:pt-28">
      <div className="mx-auto max-w-6xl">
        <MessagesApp initialConversationId={typeof c === "string" ? c : ""} />
      </div>
    </main>
  );
}
