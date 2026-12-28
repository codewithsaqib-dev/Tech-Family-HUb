import type { Metadata } from "next";
import { ShortlistView } from "@/components/sections/company3/ShortlistView";

export const metadata: Metadata = { title: "Talent list" };

export default function ShortlistPage() {
  return <ShortlistView />;
}
