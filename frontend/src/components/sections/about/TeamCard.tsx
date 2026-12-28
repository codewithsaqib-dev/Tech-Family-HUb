import Image from "next/image";
import { Card } from "@/components/ui/Card";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? "") +
    (parts.length > 1 ? parts[parts.length - 1]![0] : "")
  ).toUpperCase();
}

interface TeamCardProps {
  name: string;
  role: string;
  photo: string | null;
  linkedin: string;
}

export function TeamCard({ name, role, photo, linkedin }: TeamCardProps) {
  return (
    <Card lift className="flex h-full flex-col items-center text-center">
      <div className="relative flex h-[88px] w-[88px] items-center justify-center overflow-hidden rounded-full border-2 border-electric/40 bg-electric/[0.06]">
        {photo ? (
          <Image
            src={photo}
            alt={`Photo of ${name}`}
            fill
            sizes="88px"
            className="object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="font-heading text-2xl font-semibold text-electric"
          >
            {initials(name)}
          </span>
        )}
      </div>
      <h3 className="mt-4 font-heading text-base font-bold text-white">
        {name}
      </h3>
      <p className="mt-1.5 text-[13px] leading-snug text-electric">{role}</p>
      <div className="mt-auto pt-4">
        <a
          href={linkedin}
          target="_blank"
          rel="noopener noreferrer"
          className="chip px-3 text-xs"
          aria-label={`${name} on LinkedIn`}
        >
          LinkedIn
        </a>
      </div>
    </Card>
  );
}
