import Link from "next/link";
import { Handshake, HeartHandshake } from "lucide-react";
import { SITE } from "@/lib/constants";
import { cn } from "@/lib/cn";

/** Fix List 2 #14: "Partner with us" (universities, software houses, companies) and "Support us" (donations). */
export function SupportButtons({
  partnerLabel = "Partner with us",
  supportLabel = "Support us",
  className,
  size = "md",
}: {
  partnerLabel?: string;
  supportLabel?: string;
  className?: string;
  size?: "sm" | "md";
}) {
  const btn = cn("btn btn-outline", size === "sm" && "btn-sm");
  return (
    <div className={cn("flex flex-wrap items-center justify-center gap-2", className)}>
      <Link href={SITE.partnerHref} className={btn}>
        <Handshake aria-hidden="true" className="h-4 w-4" />
        {partnerLabel}
      </Link>
      <Link href="/support" className={btn}>
        <HeartHandshake aria-hidden="true" className="h-4 w-4 text-sunset" />
        {supportLabel}
      </Link>
    </div>
  );
}
