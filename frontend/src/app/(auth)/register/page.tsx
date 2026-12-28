import { redirect } from "next/navigation";

/** Registration lives on /join (the Join form from the design). */
export default function RegisterPage({
  searchParams,
}: {
  searchParams: { role?: string };
}) {
  redirect(
    searchParams.role
      ? `/join?role=${encodeURIComponent(searchParams.role)}`
      : "/join",
  );
}
