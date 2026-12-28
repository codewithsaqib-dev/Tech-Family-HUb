import type { Metadata } from "next";
import { FadeUp } from "@/components/motion/FadeUp";
import { AuthHeading } from "@/components/sections/auth/AuthHeading";
import { ForgotPasswordForm } from "@/components/sections/auth/ForgotPasswordForm";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading
        eyebrow="Account help"
        title="Forgot password"
        text="Enter your email and we will send you a link to reset your password."
      />
      <FadeUp delay={0.1}>
        <ForgotPasswordForm />
      </FadeUp>
    </>
  );
}
