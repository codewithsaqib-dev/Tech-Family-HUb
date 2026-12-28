import type { Metadata } from "next";
import { AdminFreelance } from "@/components/sections/freelance/AdminFreelance";

export const metadata: Metadata = { title: "Freelance admin" };

export default function Page() {
  return <AdminFreelance />;
}
