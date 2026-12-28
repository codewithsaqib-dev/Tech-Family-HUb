import { fileUrl } from "@/lib/api";
import { cn } from "@/lib/cn";

const SIZES = { sm: "h-9 w-9 text-xs", md: "h-14 w-14 text-base", lg: "h-24 w-24 text-2xl" };

export function Avatar({
  id,
  name,
  size = "md",
  className,
}: {
  id: string | null;
  name: string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return id ? (
    // eslint-disable-next-line @next/next/no-img-element -- uploaded file served by our API
    <img
      src={fileUrl(id)}
      alt=""
      className={cn("shrink-0 rounded-full border border-line object-cover", SIZES[size], className)}
    />
  ) : (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-electric/15 font-heading font-semibold text-electric",
        SIZES[size],
        className,
      )}
    >
      {initials}
    </span>
  );
}
