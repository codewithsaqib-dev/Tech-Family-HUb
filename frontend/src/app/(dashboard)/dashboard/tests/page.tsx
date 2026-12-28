import type { Metadata } from "next";
import { MyTests } from "@/components/sections/tests/MyTests";

export const metadata: Metadata = { title: "Skill tests" };

export default function DashboardTestsPage() {
  return <MyTests />;
}
