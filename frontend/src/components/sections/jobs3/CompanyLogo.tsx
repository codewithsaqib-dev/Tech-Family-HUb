import { Building2 } from "lucide-react";
import { fileUrl } from "@/lib/api";
import { cn } from "@/lib/cn";

export function CompanyLogo({ id, size = "md" }: { id: string | null; size?: "md" | "lg" }) {
  const box = size === "lg" ? "h-20 w-20" : "h-12 w-12";
  return id ? (
    // eslint-disable-next-line @next/next/no-img-element -- uploaded logo
    <img src={fileUrl(id)} alt="" className={cn(box, "shrink-0 rounded-tile border border-line bg-snow object-contain p-1")} />
  ) : (
    <span aria-hidden="true" className={cn(box, "inline-flex shrink-0 items-center justify-center rounded-tile bg-electric/15 text-electric")}>
      <Building2 className="h-1/2 w-1/2" />
    </span>
  );
}
