import { Suspense } from "react";
import type { Metadata } from "next";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { MessagesView } from "@/components/sections/inbox/MessagesView";

export const metadata: Metadata = { title: "Messages" };

export default function MessagesPage() {
  return (
    <>
      <DashboardHeader title="Messages" text="Talk to companies, clients and members here, without sharing your number." />
      <Suspense>
        <MessagesView />
      </Suspense>
    </>
  );
}
