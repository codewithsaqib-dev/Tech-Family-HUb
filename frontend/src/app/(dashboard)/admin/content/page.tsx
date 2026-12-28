import type { Metadata } from "next";
import { AdminContent } from "@/components/sections/learn/AdminContent";

export const metadata: Metadata = { title: "Content admin" };

export default function Page() {
  return <AdminContent />;
}
