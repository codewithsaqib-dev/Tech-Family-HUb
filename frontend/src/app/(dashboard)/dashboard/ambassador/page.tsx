import type { Metadata } from "next";
import { AmbassadorDashboard } from "@/components/sections/community/AmbassadorDashboard";

export const metadata: Metadata = { title: "Campus Ambassador" };

export default function Page() {
  return <AmbassadorDashboard />;
}
