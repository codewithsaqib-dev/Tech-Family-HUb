import type { Metadata } from "next";
import { Suspense } from "react";
import { FadeUp } from "@/components/motion/FadeUp";
import { AuthHeading } from "@/components/sections/auth/AuthHeading";
import { AuthTabs } from "@/components/sections/auth/AuthTabs";
import { LoginForm } from "@/components/sections/auth/LoginForm";
import { getDict } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  const t = getDict();
  return (
    <>
      <AuthTabs active="login" />
      <AuthHeading
        eyebrow={t.auth.welcome}
        title={t.auth.loginTitle}
        text={t.auth.loginText}
      />
      <FadeUp delay={0.1}>
        <Suspense
          fallback={<div className="skeleton h-[380px] rounded-card" />}
        >
          <LoginForm />
        </Suspense>
      </FadeUp>
    </>
  );
}
