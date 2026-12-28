"use client";

import { useState } from "react";
import { Check, Copy, Pin, PinOff } from "lucide-react";
import { jobsApi } from "@/lib/endpoints/jobs";
import { errorMessage } from "@/lib/api";
import { Button } from "@/components/ui/Button";

/** #69 pin to Featured, #123 copy a ready-made WhatsApp Channel post. */
export function JobPromoteButtons({ id, pinned }: { id: string; pinned: boolean }) {
  const [isPinned, setPinned] = useState(pinned);
  const [copied, setCopied] = useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" onClick={async () => {
        try { await jobsApi.pin(id, !isPinned); setPinned(!isPinned); } catch (e) { window.alert(errorMessage(e)); }
      }} aria-pressed={isPinned} title="Featured (pinned to the top)">
        {isPinned ? <PinOff aria-hidden="true" className="h-4 w-4" /> : <Pin aria-hidden="true" className="h-4 w-4" />}
        {isPinned ? "Unpin" : "Feature"}
      </Button>
      <Button size="sm" variant="ghost" title="Copy a post for the WhatsApp Channel" onClick={async () => {
        const { text } = await jobsApi.shareText(id);
        await navigator.clipboard.writeText(text);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2500);
      }}>
        {copied ? <Check aria-hidden="true" className="h-4 w-4" /> : <Copy aria-hidden="true" className="h-4 w-4" />}
        {copied ? "Copied" : "WhatsApp post"}
      </Button>
    </>
  );
}
