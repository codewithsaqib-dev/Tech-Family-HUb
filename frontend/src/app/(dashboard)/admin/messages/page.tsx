import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { MessagesList } from "@/components/sections/admin/MessagesList";

export default function AdminMessagesPage() {
  return (
    <>
      <DashboardHeader
        title="Contact messages"
        text="Messages sent through the Contact page, newest first."
      />
      <MessagesList />
    </>
  );
}
