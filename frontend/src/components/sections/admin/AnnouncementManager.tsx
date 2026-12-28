"use client";

import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { announcementSchema, type AnnouncementValues } from "@/lib/validators";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import type { Announcement } from "@/types";

const EMPTY: AnnouncementValues = { message: "", link: "", is_active: true };

/** #21: the site-wide announcement bar. Fix List 2 #9: up to five can be live together; the bar runs them one
 *  after another like a news ticker. */
export function AnnouncementManager() {
  const [items, setItems] = useState<Announcement[] | null>(null);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AnnouncementValues>({
    resolver: zodResolver(announcementSchema),
    defaultValues: EMPTY,
  });

  const load = useCallback(async () => {
    try {
      setItems(await api.admin.announcements());
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onSubmit = async (v: AnnouncementValues) => {
    setError(null);
    const payload = {
      message: v.message,
      link: v.link || null,
      is_active: v.is_active,
    };
    try {
      if (editing) await api.admin.updateAnnouncement(editing.id, payload);
      else await api.admin.createAnnouncement(payload);
      setEditing(null);
      reset(EMPTY);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const startEdit = (a: Announcement) => {
    setEditing(a);
    reset({ message: a.message, link: a.link ?? "", is_active: a.is_active });
  };

  const setActive = async (a: Announcement, is_active: boolean) => {
    setBusy(a.id);
    setError(null);
    try {
      await api.admin.updateAnnouncement(a.id, {
        message: a.message,
        link: a.link,
        is_active,
      });
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const remove = async (a: Announcement) => {
    if (!window.confirm("Delete this announcement?")) return;
    setBusy(a.id);
    try {
      await api.admin.deleteAnnouncement(a.id);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <Card as="section" aria-labelledby="ann-form-title">
        <h2
          id="ann-form-title"
          className="font-heading text-lg font-semibold text-white"
        >
          {editing ? "Edit announcement" : "New announcement"}
        </h2>
        <form
          method="post"
          noValidate
          onSubmit={handleSubmit(onSubmit)}
          className="mt-5 grid gap-x-4 gap-y-5 md:grid-cols-[2fr_1fr]"
        >
          <FormField
            id="ann-message"
            label="Message"
            required
            error={errors.message?.message}
            hint="Up to 200 characters."
          >
            <Input
              id="ann-message"
              placeholder="e.g. Free online React session tomorrow at 8 pm"
              error={errors.message?.message}
              {...register("message")}
            />
          </FormField>
          <FormField
            id="ann-link"
            label="Link (optional)"
            error={errors.link?.message}
            hint="A page like /opportunities or https://..."
          >
            <Input
              id="ann-link"
              placeholder="/opportunities"
              error={errors.link?.message}
              {...register("link")}
            />
          </FormField>
          <div className="md:col-span-2">
            <Checkbox
              id="ann-active"
              label="Show it on the website now (up to 5 run together in the news ticker)"
              {...register("is_active")}
            />
          </div>
          {error && (
            <Alert tone="error" className="md:col-span-2">
              {error}
            </Alert>
          )}
          <div className="flex gap-2 md:col-span-2">
            <Button type="submit" loading={isSubmitting}>
              {editing ? "Save" : "Publish"}
            </Button>
            {editing && (
              <Button
                variant="ghost"
                onClick={() => {
                  setEditing(null);
                  reset(EMPTY);
                }}
              >
                Cancel
              </Button>
            )}
          </div>
        </form>
      </Card>

      <Card as="section" aria-labelledby="ann-list-title">
        <h2
          id="ann-list-title"
          className="font-heading text-lg font-semibold text-white"
        >
          Recent announcements
        </h2>
        {items === null ? (
          <div className="skeleton mt-4 h-20 rounded-tile" />
        ) : items.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Nothing yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {items.map((a) => (
              <li
                key={a.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm text-white">
                    {a.is_active ? (
                      <Badge tone="success">Live</Badge>
                    ) : (
                      <Badge tone="blue">Hidden</Badge>
                    )}
                    {a.message}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {a.link ? `${a.link} · ` : ""}
                    {formatDate(a.created_at)}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => startEdit(a)}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={busy === a.id}
                    onClick={() => void setActive(a, !a.is_active)}
                  >
                    {a.is_active ? "Hide" : "Show"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy === a.id}
                    onClick={() => void remove(a)}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
