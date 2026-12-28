import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminCommunity } from "@/components/sections/community/AdminCommunity";

export const metadata: Metadata = { title: "Community admin" };

export default function Page() {
  return (
    <Suspense>
      <AdminCommunity />
    </Suspense>
  );
}
