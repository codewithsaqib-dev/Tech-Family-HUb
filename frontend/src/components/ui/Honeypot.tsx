import type { UseFormRegisterReturn } from "react-hook-form";

/** Spam trap: hidden from people and screen readers, often filled by bots. */
export function Honeypot({
  registration,
  idPrefix,
}: {
  registration: UseFormRegisterReturn;
  idPrefix: string;
}) {
  const id = `${idPrefix}-website`;
  return (
    <div className="hp-field" aria-hidden="true">
      <label htmlFor={id}>Leave this field empty</label>
      <input
        id={id}
        type="text"
        tabIndex={-1}
        autoComplete="off"
        {...registration}
      />
    </div>
  );
}
