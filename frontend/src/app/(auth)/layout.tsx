import type { ReactNode } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Navbar />
      <main
        id="main"
        className="container flex min-h-[calc(100vh-4rem)] items-start justify-center py-12 md:py-16"
      >
        <div className="w-full max-w-[440px]">{children}</div>
      </main>
      <Footer />
    </>
  );
}
