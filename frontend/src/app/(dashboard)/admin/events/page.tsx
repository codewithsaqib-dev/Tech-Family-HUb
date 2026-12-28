import type { Metadata } from "next";
import { AdminEvents } from "@/components/sections/events/AdminEvents";

export const metadata: Metadata = { title: "Events admin" };

export default function Page() {
  return <AdminEvents />;
}
