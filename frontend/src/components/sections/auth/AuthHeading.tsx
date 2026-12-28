import { FadeUp } from "@/components/motion/FadeUp";
import { Eyebrow } from "@/components/ui/Eyebrow";

export function AuthHeading({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text: string;
}) {
  return (
    <FadeUp className="mb-7 text-center">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h1 className="mt-3 font-heading text-3xl font-bold text-white sm:text-[2.25rem]">
        {title}
      </h1>
      <p className="mt-3 text-sm text-ink/90">{text}</p>
    </FadeUp>
  );
}
