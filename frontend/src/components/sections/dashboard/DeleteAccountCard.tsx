"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api, errorMessage } from "@/lib/api";
import {
  deleteAccountSchema,
  type DeleteAccountValues,
} from "@/lib/validators";
import { useAuth } from "@/hooks/useAuth";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";

/** #28: delete the account for good. Needs the password and the word DELETE. */
export function DeleteAccountCard() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const noPassword = Boolean(user?.oauth_only);
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DeleteAccountValues>({
    resolver: zodResolver(deleteAccountSchema),
    defaultValues: { password: noPassword ? "-" : "", confirm: "" as "DELETE" },
  });

  const onSubmit = async (v: DeleteAccountValues) => {
    setServerError(null);
    try {
      await api.users.deleteMe(v);
      await logout();
      router.replace("/?account=deleted");
      router.refresh();
    } catch (err) {
      setServerError(errorMessage(err));
    }
  };

  return (
    <Card
      as="section"
      aria-labelledby="delete-title"
      className="border-red-500/30"
    >
      <h2
        id="delete-title"
        className="font-heading text-lg font-semibold text-white"
      >
        Delete account
      </h2>
      <p className="mt-1 text-sm text-muted">
        This removes your account, profile, posts, saved jobs and reports
        forever. It cannot be undone.
      </p>
      {!open ? (
        <Button
          variant="danger"
          size="sm"
          className="mt-4"
          onClick={() => setOpen(true)}
        >
          Delete my account
        </Button>
      ) : (
        <form
          method="post"
          noValidate
          onSubmit={handleSubmit(onSubmit)}
          className="mt-5 grid gap-x-4 gap-y-5 md:grid-cols-2"
        >
          {!noPassword && (<FormField
            id="del-password"
            label="Your password"
            required
            error={errors.password?.message}
          >
            <Input
              id="del-password"
              type="password"
              autoComplete="current-password"
              error={errors.password?.message}
              {...register("password")}
            />
          </FormField>)}
          <FormField
            id="del-confirm"
            label='Type "DELETE" to confirm'
            required
            error={errors.confirm?.message}
          >
            <Input
              id="del-confirm"
              autoComplete="off"
              placeholder="DELETE"
              error={errors.confirm?.message}
              {...register("confirm")}
            />
          </FormField>
          {serverError && (
            <Alert tone="error" className="md:col-span-2">
              {serverError}
            </Alert>
          )}
          <div className="flex gap-2 md:col-span-2">
            <Button type="submit" variant="danger" loading={isSubmitting}>
              Delete forever
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
