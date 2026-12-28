"use client";

import { useEffect, useState } from "react";
import { CalendarDays } from "lucide-react";
import { eventsApi } from "@/lib/endpoints/events";
import { useAuth } from "@/hooks/useAuth";
import type { EventItem } from "@/types/phase3";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { EventCard } from "@/components/sections/events/EventCard";

export function EventsList({ initial = "upcoming" }: { initial?: "upcoming" | "past" | "recordings" }) {
  const { user } = useAuth();
  const [when, setWhen] = useState(initial);
  const [items, setItems] = useState<EventItem[] | null>(null);
  useEffect(() => {
    setItems(null);
    eventsApi.list(when).then(setItems).catch(() => setItems([]));
  }, [when, user?.id]);
  return (
    <>
      <div className="mb-6 flex gap-2">
        <Chip active={when === "upcoming"} onClick={() => setWhen("upcoming")}>Upcoming</Chip>
        <Chip active={when === "past"} onClick={() => setWhen("past")}>Past events</Chip>
        <Chip active={when === "recordings"} onClick={() => setWhen("recordings")}>Recordings</Chip>
      </div>
      {!items ? <Spinner /> : items.length === 0 ? (
        <EmptyState icon={CalendarDays} title={when === "upcoming" ? "No upcoming events" : "Nothing here yet"} text="Follow our WhatsApp Channel to hear about new sessions." />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map((e) => <li key={e.id}><EventCard e={e} /></li>)}</ul>
      )}
    </>
  );
}
