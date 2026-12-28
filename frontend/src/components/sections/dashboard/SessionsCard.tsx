"use client";

import { useEffect, useState } from "react";
import { Laptop, Smartphone } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { deviceName, securityApi, type SessionItem } from "@/lib/endpoints/security";
import { formatDate } from "@/lib/format";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";

/** #49 where you are logged in, with "log out" per device and for all other devices. */
export function SessionsCard() {
  const [items, setItems] = useState<SessionItem[] | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const load = () => securityApi.sessions().then(setItems).catch(() => setItems([]));
  useEffect(() => { void load(); }, []);
  const others = (items ?? []).filter((s) => !s.current).length;
  return (
    <Card as="section" aria-labelledby="sess-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="sess-title" className="font-heading text-lg font-semibold text-white">Where you&apos;re logged in</h2>
          <p className="mt-1 text-sm text-muted">Don&apos;t recognise a device? Log it out and change your password.</p>
        </div>
        {others > 0 && (
          <Button size="sm" variant="outline" onClick={async () => {
            if (!window.confirm("Log out of every other device?")) return;
            try { setMsg({ tone: "success", text: (await securityApi.endOthers()).message }); void load(); }
            catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
          }}>Log out all other devices</Button>
        )}
      </div>
      {msg && <Alert tone={msg.tone} className="mt-4">{msg.text}</Alert>}
      {!items ? <Spinner /> : (
        <ul className="mt-4 divide-y divide-line">
          {items.map((s) => {
            const mobile = /Android|iPhone|iPad/.test(s.user_agent ?? "");
            const Icon = mobile ? Smartphone : Laptop;
            return (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3">
                  <Icon aria-hidden="true" className="h-5 w-5 text-muted" />
                  <div>
                    <p className="text-sm text-white">{deviceName(s.user_agent)} {s.current && <Badge tone="success">This device</Badge>}</p>
                    <p className="text-xs text-muted">Since {formatDate(s.started_at)} · last active {formatDate(s.last_active_at)}{s.ip ? ` · network ${s.ip}` : ""}</p>
                  </div>
                </div>
                {!s.current && <Button size="sm" variant="ghost" onClick={async () => { await securityApi.endSession(s.id); void load(); }}>Log out</Button>}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
