import { Suspense } from "react";
import type { Metadata } from "next";
import { CareerEditor } from "@/components/sections/career/CareerEditor";

export const metadata: Metadata = { title: "Career profile" };

export default function CareerPage() {
  return (
    <Suspense>
      <CareerEditor />
    </Suspense>
  );
}
