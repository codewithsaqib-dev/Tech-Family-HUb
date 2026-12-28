import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SIGNUP_ROLE_OPTIONS } from "@/lib/signup";
import { IconTile } from "@/components/ui/IconTile";
import { OAuthButtons } from "@/components/sections/auth/OAuthButtons";

/** Sign-up step 1 (#26): pick what you are, then the matching form opens. */
export function RolePicker({ oauth }: { oauth?: string | null }) {
  const extra = oauth ? `&oauth=${encodeURIComponent(oauth)}` : "";
  return (
    <section aria-labelledby="role-picker-title">
      <h2
        id="role-picker-title"
        className="mb-4 text-center font-heading text-xl font-semibold text-white"
      >
        First, tell us who you are
      </h2>
      {!oauth && (
        <div className="mx-auto mb-6 max-w-sm">
          <OAuthButtons />
        </div>
      )}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SIGNUP_ROLE_OPTIONS.map((o) => (
          <li key={o.role}>
            <Link
              href={`/join?role=${o.role}${extra}`}
              className="glass-card group flex h-full items-start gap-4 p-5 transition hover:border-electric/50 focus-visible:border-electric"
            >
              <IconTile icon={o.icon} size="lg" />
              <span className="flex-1">
                <span className="flex items-center justify-between gap-2 font-heading text-base font-semibold text-white">
                  {o.title}
                  <ArrowRight
                    aria-hidden="true"
                    className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-electric"
                  />
                </span>
                <span className="mt-1 block text-sm text-muted">{o.text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-center text-sm text-muted">
        Already a member?{" "}
        <Link href="/login" className="text-link">
          Log in
        </Link>
      </p>
    </section>
  );
}
