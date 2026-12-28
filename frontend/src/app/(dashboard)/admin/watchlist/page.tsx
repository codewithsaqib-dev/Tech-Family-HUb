import type { Metadata } from "next";
import { WatchlistManager } from "@/components/sections/company3/WatchlistManager";

export const metadata: Metadata = { title: "Watch list" };

export default function WatchlistPage() {
  return <WatchlistManager />;
}
