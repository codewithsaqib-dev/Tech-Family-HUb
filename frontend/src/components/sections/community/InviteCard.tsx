"use client";

import { useEffect, useState } from "react";
import { Check, Copy, MessageCircle, Share2 } from "lucide-react";
import { communityApi } from "@/lib/endpoints/community";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

/** #45 invite friends: your own link, how many joined, share buttons. */
export function InviteCard() {
  const [d, setD] = useState<{ code: string; joined: number; qualified: number } | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    communityApi.invite().then(setD).catch(() => undefined);
  }, []);
  if (!d) return null;
  const link = `${window.location.origin}/join?ref=${encodeURIComponent(d.code)}`;
  const text = `Join me on Tech Family Hub, Pakistan's tech community: ${link}`;
  return (
    <Card>
      <h2 className="font-heading text-base font-semibold text-white">Invite friends</h2>
      <p className="mt-1 text-sm text-muted">{d.joined} joined with your link · {d.qualified} completed their profile (10 points each)</p>
      <p className="mt-3 break-all rounded-tile bg-black/30 p-2 font-mono text-xs text-white">{link}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={async () => { await navigator.clipboard.writeText(link); setCopied(true); window.setTimeout(() => setCopied(false), 2000); }}>
          {copied ? <Check aria-hidden="true" className="h-4 w-4" /> : <Copy aria-hidden="true" className="h-4 w-4" />} {copied ? "Copied" : "Copy link"}
        </Button>
        <a className="btn btn-outline btn-sm" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer"><MessageCircle aria-hidden="true" className="h-4 w-4" /> WhatsApp</a>
        <a className="btn btn-outline btn-sm" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`} target="_blank" rel="noreferrer"><Share2 aria-hidden="true" className="h-4 w-4" /> Facebook</a>
      </div>
    </Card>
  );
}
