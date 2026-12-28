"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Lock, MapPin, Video } from "lucide-react";
import { communityApi } from "@/lib/endpoints/community";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import type { GroupItem, GroupMemberItem } from "@/types/phase3";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { Board } from "@/components/sections/community/Board";
import { GROUP_KIND } from "@/components/sections/community/GroupsList";

export function GroupView({ slug }: { slug: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const [g, setG] = useState<GroupItem | null>(null);
  const [members, setMembers] = useState<GroupMemberItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const grp = await communityApi.group(slug);
      setG(grp);
      if (grp.my_status === "active" || grp.can_manage) setMembers(await communityApi.groupMembers(grp.id).catch(() => []));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [slug]);
  useEffect(() => { void load(); }, [load, user?.id]);

  if (error && !g) return <Alert tone="error">{error}</Alert>;
  if (!g) return <Spinner />;
  const member = g.my_status === "active";
  const canRead = !g.is_private || member || g.can_manage;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-6">
        <Card>
          <div className="flex flex-wrap gap-1.5"><Badge tone="blue">{GROUP_KIND[g.kind]}</Badge>{g.is_private && <Badge><Lock aria-hidden="true" className="mr-1 inline h-3 w-3" />Private</Badge>}</div>
          <h1 className="mt-3 font-heading text-2xl font-bold text-white">{g.name}</h1>
          <p className="mt-3 whitespace-pre-line text-sm text-ink">{g.description}</p>
          <div className="mt-4 flex flex-wrap gap-4 text-sm text-muted">
            {g.city && <span className="inline-flex items-center gap-1"><MapPin aria-hidden="true" className="h-4 w-4" />{g.city}</span>}
            {g.schedule && <span className="inline-flex items-center gap-1"><CalendarClock aria-hidden="true" className="h-4 w-4" />{g.schedule}</span>}
            <span>{g.members} members</span>
          </div>
          {g.meet_link && <a href={g.meet_link} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm mt-4"><Video aria-hidden="true" className="h-4 w-4" /> Join the live class (Google Meet)</a>}
          <div className="mt-4 flex gap-2">
            {!g.my_status && (
              <Button size="sm" onClick={async () => {
                if (!user) return router.push(`/login?next=/community/groups/${slug}`);
                const msg = g.requires_approval ? window.prompt("Introduce yourself in one line (the group lead reads this)") : null;
                if (g.requires_approval && msg === null) return;
                try { setG(await communityApi.joinGroup(g.id, msg)); void load(); } catch (e) { setError(errorMessage(e)); }
              }}>{g.requires_approval ? "Request to join" : "Join group"}</Button>
            )}
            {g.my_status === "pending" && <Badge>Request sent. Waiting for approval.</Badge>}
            {g.my_status && <Button size="sm" variant="ghost" onClick={async () => { setG(await communityApi.leaveGroup(g.id)); setMembers([]); }}>Leave</Button>}
          </div>
        </Card>
        {canRead ? <Board kind="discussion" groupId={g.id} /> : <Alert tone="info">Posts in this group are for members only.</Alert>}
      </div>
      <aside className="space-y-4">
        {g.lead && <Card><p className="text-xs text-muted">Group lead</p><p className="text-white">{g.lead.full_name}</p></Card>}
        {members.length > 0 && (
          <Card>
            <h2 className="mb-3 font-heading text-sm font-semibold text-white">Members</h2>
            <ul className="space-y-2 text-sm">
              {members.map((m) => (
                <li key={m.person.id} className="flex items-center justify-between gap-2">
                  <span className="text-ink">{m.person.full_name}{m.role === "lead" && <span className="text-xs text-muted"> · lead</span>}</span>
                  {m.status === "pending" && g.can_manage && (
                    <span className="flex gap-1">
                      <Button size="sm" onClick={async () => setMembers(await communityApi.decideMember(g.id, m.person.id, true))}>Accept</Button>
                      <Button size="sm" variant="ghost" onClick={async () => setMembers(await communityApi.decideMember(g.id, m.person.id, false))}>No</Button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {members.some((m) => m.status === "pending" && m.message) && g.can_manage && (
              <ul className="mt-3 space-y-1 text-xs text-muted">{members.filter((m) => m.status === "pending" && m.message).map((m) => <li key={m.person.id}>{m.person.full_name}: {m.message}</li>)}</ul>
            )}
          </Card>
        )}
      </aside>
    </div>
  );
}
