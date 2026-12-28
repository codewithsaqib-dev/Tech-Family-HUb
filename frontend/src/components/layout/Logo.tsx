import Link from "next/link";
import { SITE } from "@/lib/constants";
import { cn } from "@/lib/cn";

/** Logo mark (person with circuit lines) + wordmark. */
export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn("inline-flex min-h-11 items-center gap-2.5", className)}
      aria-label={`${SITE.name} home`}
    >
      <svg
        viewBox="0 0 32 32"
        className="h-7 w-7 text-electric"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="16" cy="9.5" r="3.6" fill="currentColor" />
        <path
          d="M10.5 25.5v-5.2c0-3 2.5-5.5 5.5-5.5s5.5 2.5 5.5 5.5v5.2a1.5 1.5 0 0 1-1.5 1.5h-8a1.5 1.5 0 0 1-1.5-1.5Z"
          fill="currentColor"
        />
        <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
          <path d="M8.5 13.5H5M8.5 18H3.5M8.5 22.5H5M23.5 13.5H27M23.5 18h5M23.5 22.5H27M11 6 9 4M21 6l2-2" />
        </g>
        <g fill="currentColor">
          <circle cx="4" cy="13.5" r="1.1" />
          <circle cx="2.6" cy="18" r="1.1" />
          <circle cx="4" cy="22.5" r="1.1" />
          <circle cx="28" cy="13.5" r="1.1" />
          <circle cx="29.4" cy="18" r="1.1" />
          <circle cx="28" cy="22.5" r="1.1" />
        </g>
      </svg>
      <span className="font-heading text-[17px] font-semibold text-white">
        {SITE.name}
      </span>
    </Link>
  );
}
