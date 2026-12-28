import type { Metadata } from "next";
import { MyApplications } from "@/components/sections/jobs3/MyApplications";

export const metadata: Metadata = { title: "My applications" };

export default function ApplicationsPage() {
  return <MyApplications />;
}
