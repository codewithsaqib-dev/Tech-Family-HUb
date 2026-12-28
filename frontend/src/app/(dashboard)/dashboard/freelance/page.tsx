import { Suspense } from "react";
import type { Metadata } from "next";
import { FreelanceDashboard } from "@/components/sections/freelance/FreelanceDashboard";

export const metadata: Metadata = { title: "Freelance" };

export default function Page() {
  return (
    <Suspense>
      <FreelanceDashboard />
    </Suspense>
  );
}
