"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api, ApiError, errorMessage } from "@/lib/api";
import {
  contactSchema,
  toContactPayload,
  type ContactValues,
} from "@/lib/validators";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Honeypot } from "@/components/ui/Honeypot";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";

const EMPTY: ContactValues = {
  name: "",
  email: "",
  subject: "",
  message: "",
  website: "",
};

export function ContactForm({ initialSubject = "" }: { initialSubject?: string }) {
  const [sent, setSent] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { ...EMPTY, subject: initialSubject },
  });

  const onSubmit = async (values: ContactValues) => {
    setServerError(null);
    setSent(null);
    try {
      const res = await api.contact.send(toContactPayload(values));
      setSent(res.message);
      reset(EMPTY);
    } catch (err) {
      if (err instanceof ApiError) {
        for (const [field, msg] of Object.entries(err.fieldErrors)) {
          if (field in EMPTY)
            setError(field as keyof ContactValues, { message: msg });
        }
      }
      setServerError(errorMessage(err));
    }
  };

  return (
    <div className="glass-card h-full p-5 sm:p-7">
      <h2 className="font-heading text-xl font-bold text-white sm:text-[1.35rem]">
        Send us a message
      </h2>
      <form
        noValidate
        onSubmit={handleSubmit(onSubmit)}
        className="relative mt-5 space-y-5"
      >
        <Honeypot registration={register("website")} idPrefix="contact" />
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
          <FormField
            id="contact-name"
            label="Name"
            required
            error={errors.name?.message}
          >
            <Input
              id="contact-name"
              placeholder="Your full name"
              autoComplete="name"
              error={errors.name?.message}
              {...register("name")}
            />
          </FormField>
          <FormField
            id="contact-email"
            label="Email"
            required
            error={errors.email?.message}
          >
            <Input
              id="contact-email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              error={errors.email?.message}
              {...register("email")}
            />
          </FormField>
        </div>
        <FormField
          id="contact-subject"
          label="Subject"
          required
          error={errors.subject?.message}
        >
          <Input
            id="contact-subject"
            placeholder="What is this about?"
            error={errors.subject?.message}
            {...register("subject")}
          />
        </FormField>
        <FormField
          id="contact-message"
          label="Message"
          required
          error={errors.message?.message}
        >
          <Textarea
            id="contact-message"
            rows={5}
            placeholder="Write your message"
            error={errors.message?.message}
            {...register("message")}
          />
        </FormField>

        <div aria-live="polite" className="empty:hidden">
          {sent && <Alert tone="success">{sent}</Alert>}
          {serverError && <Alert tone="error">{serverError}</Alert>}
        </div>

        <Button type="submit" loading={isSubmitting}>
          Send Message
        </Button>
      </form>
    </div>
  );
}
