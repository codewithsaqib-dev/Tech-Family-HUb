import type { Metadata } from "next";
import { MentorshipDashboard } from "@/components/sections/community/MentorshipDashboard";

export const metadata: Metadata = { title: "Mentorship" };

export default function Page() {
  return <MentorshipDashboard />;
}
