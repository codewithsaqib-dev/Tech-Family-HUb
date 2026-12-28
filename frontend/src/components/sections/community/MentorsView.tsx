"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HeartHandshake } from "lucide-react";
import { communityApi } from "@/lib/endpoints/community";
import { FIELDS, FIELD_LABEL } from "@/lib/constants";
import { useAuth } from "@/hooks/useAuth";
import type { FieldKey } from "@/types";
import type { MentorItem } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { Avatar } from "@/components/sections/career/Avatar";

/** #17 mentors approved by admins; students request a session. */
export function MentorsView() {
  const { user } = useAuth();
  const router = useRouter();
  const [field, setField] = useState("");
  const [items, setItems] = useState<MentorItem[] | null>(null);
  const [booking, setBooking] = useState<MentorItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    communityApi.mentors(field || undefined).then(setItems).catch(() => setItems([]));
  }, [field]);
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Select id="m-field" aria-label="Field" className="max-w-xs" value={field} onChange={(e) => setField(e.target.value)} options={FIELDS} placeholder="All fields" />
        <Link href="/dashboard/mentorship" className="btn btn-outline btn-sm">Become a mentor / my sessions</Link>
      </div>
      {notice && <Alert tone="success" className="mb-4">{notice}</Alert>}
      {!items ? <Spinner /> : items.length === 0 ? <EmptyState icon={HeartHandshake} title="No mentors yet" text="Senior members can apply to be mentors." /> : (
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((m) => (
            <li key={m.person.id}>
              <Card className="flex h-full flex-col">
                <div className="flex items-center gap-3">
                  <Avatar id={m.person.avatar_id} name={m.person.full_name} />
                  <div>
                    <p className="font-medium text-white">{m.person.username ? <Link href={`/u/${m.person.username}`} className="hover:underline">{m.person.full_name}</Link> : m.person.full_name}</p>
                    {m.headline && <p className="text-xs text-muted">{m.headline}</p>}
                  </div>
                </div>
                <p className="mt-3 text-xs text-muted">{m.fields.map((f) => FIELD_LABEL[f as FieldKey] ?? f).join(", ")}</p>
                <p className="mt-2 line-clamp-4 text-sm text-ink">{m.experience}</p>
                <p className="mt-2 text-xs text-muted">Free time: {m.availability}</p>
                <Button className="mt-auto" size="sm" disabled={user?.id === m.person.id} onClick={() => (user ? setBooking(m) : router.push("/login?next=/community/mentors"))}>Request a session</Button>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <Modal open={booking !== null} title={`Session with ${booking?.person.full_name ?? ""}`} onClose={() => setBooking(null)}>
        {booking && (
          <FieldsForm idPrefix="ms" submitLabel="Send request"
            fields={[
              { name: "topic", label: "Topic", type: "text", required: true, max: 150 },
              { name: "message", label: "What do you need help with?", type: "textarea", required: true, max: 1500 },
              { name: "proposed_time", label: "Suggested time", type: "datetime-local" },
            ]}
            onSubmit={async (v) => {
              await communityApi.requestSession(booking.person.id, v);
              setBooking(null);
              setNotice("Request sent. The mentor will accept or suggest another time.");
            }}
            onCancel={() => setBooking(null)} />
        )}
      </Modal>
    </>
  );
}
