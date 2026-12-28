import type { Metadata } from "next";
import { Suspense } from "react";
import { FadeUp } from "@/components/motion/FadeUp";
import { AuthHeading } from "@/components/sections/auth/AuthHeading";
import { ResetPasswordForm } from "@/components/sections/auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Set a new password",
  robots: { index: false },
};

export default function ResetPasswordPage() {
  return (
    <>
      <AuthHeading
        eyebrow="Account help"
        title="Set a new password"
        text="Choose a new password. You will be logged out everywhere and can log in again with it."
      />
      <FadeUp delay={0.1}>
        <Suspense
          fallback={<div className="skeleton h-[300px] rounded-card" />}
        >
          <ResetPasswordForm />
        </Suspense>
      </FadeUp>
    </>
  );
}
