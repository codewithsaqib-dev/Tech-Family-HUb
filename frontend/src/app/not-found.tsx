import { Compass } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { IconTile } from "@/components/ui/IconTile";

export default function NotFound() {
  return (
    <>
      <Navbar />
      <main
        id="main"
        className="container flex min-h-[60vh] flex-col items-center justify-center py-16 text-center"
      >
        <IconTile icon={Compass} size="lg" />
        <h1 className="mt-5 font-heading text-3xl font-bold md:text-4xl">
          Page not found
        </h1>
        <p className="mt-3 max-w-md text-muted">
          The page you are looking for does not exist or has moved.
        </p>
        <ButtonLink href="/" className="mt-7">
          Back to home
        </ButtonLink>
      </main>
      <Footer />
    </>
  );
}
