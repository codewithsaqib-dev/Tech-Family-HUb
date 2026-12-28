import type { Metadata } from "next";
import { SIGNUP_ROLE_KEYS } from "@/lib/constants";
import { FadeUp } from "@/components/motion/FadeUp";
import { PageHero } from "@/components/sections/shared/PageHero";
import { AuthTabs } from "@/components/sections/auth/AuthTabs";
import { RegisterForm } from "@/components/sections/auth/RegisterForm";
import { JoinSidebar } from "@/components/sections/auth/JoinSidebar";
import { RolePicker } from "@/components/sections/auth/RolePicker";
import type { SignupRole } from "@/types";
import { getDict } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Become part of Pakistan's Tech Family. It takes one minute.",
};

/** Sign-up (#26): step 1 picks the role, step 2 (?role=...) shows the form for that role. */
export default function JoinPage({
  searchParams,
}: {
  searchParams: { role?: string; oauth?: string };
}) {
  const role = (SIGNUP_ROLE_KEYS as ReadonlyArray<string>).includes(
    searchParams.role ?? "",
  )
    ? (searchParams.role as SignupRole)
    : null;

  // #41 coming back from Google/LinkedIn as a new person: same steps, without email and password.
  const t = getDict();
  const oauth = searchParams.oauth && searchParams.oauth.length < 3000 ? searchParams.oauth : null;

  return (
    <>
      <PageHero
        centered
        eyebrow={t.auth.joinEyebrow}
        title={t.auth.joinTitle}
        text={
          role
            ? t.auth.joinTextForm
            : t.auth.joinTextPick
        }
      />
      <div className="container -mt-4">
        <AuthTabs active="signup" />
      </div>
      {role ? (
        <section
          aria-label="Registration"
          className="container grid items-start gap-5 pb-16 lg:grid-cols-[1fr_300px]"
        >
          <FadeUp>
            <RegisterForm key={role} role={role} oauth={oauth} />
          </FadeUp>
          <FadeUp delay={0.1}>
            <JoinSidebar />
          </FadeUp>
        </section>
      ) : (
        <section aria-label="Choose your role" className="container pb-16">
          <FadeUp>
            <RolePicker oauth={oauth} />
          </FadeUp>
        </section>
      )}
    </>
  );
}
