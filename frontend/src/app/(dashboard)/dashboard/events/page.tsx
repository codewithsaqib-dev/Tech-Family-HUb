"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { eventsApi } from "@/lib/endpoints/events";
import type { EventItem } from "@/types/phase3";
import { Spinner } from "@/components/ui/Spinner";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { EventCard } from "@/components/sections/events/EventCard";

export default function MyEventsPage() {
  const [items, setItems] = useState<EventItem[] | null>(null);
  useEffect(() => { eventsApi.mine().then(setItems).catch(() => setItems([])); }, []);
  return (
    <>
      <DashboardHeader title="My events" text="Events you registered for. Open one to see your QR code and certificate." action={<Link href="/events" className="btn btn-outline btn-sm">All events</Link>} />
      {!items ? <Spinner /> : items.length === 0 ? <p className="text-sm text-muted">You have not registered for any event yet.</p> : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map((e) => <li key={e.id}><EventCard e={e} /></li>)}</ul>
      )}
    </>
  );
}
