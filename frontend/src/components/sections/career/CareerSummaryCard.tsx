"use client";

import { useEffect, useState } from "react";
import { careerApi } from "@/lib/endpoints/career";
import type { Career } from "@/types/career";
import { CompletenessBar } from "@/components/sections/career/CompletenessBar";

/** Member dashboard: #23 completeness bar with the next hints. */
export function CareerSummaryCard() {
  const [career, setCareer] = useState<Career | null>(null);
  useEffect(() => {
    careerApi.get().then(setCareer).catch(() => undefined);
  }, []);
  if (!career) return null;
  return <CompletenessBar percent={career.completeness.percent} missing={career.completeness.missing} compact />;
}
