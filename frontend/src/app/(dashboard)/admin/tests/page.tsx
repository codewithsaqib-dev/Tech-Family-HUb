import type { Metadata } from "next";
import { AdminTestsReview } from "@/components/sections/tests/AdminTestsReview";

export const metadata: Metadata = { title: "Skill tests" };

export default function AdminTestsPage() {
  return <AdminTestsReview />;
}
