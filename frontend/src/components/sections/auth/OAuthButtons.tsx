"use client";

import { useEffect, useState } from "react";
import { oauthStartUrl, securityApi } from "@/lib/endpoints/security";

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12Z" />
    </svg>
  );
}

function LinkedInMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="#0A66C2">
      <path d="M20.4 20.5h-3.6v-5.6c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9v5.7H9.3V9h3.4v1.6c.5-.9 1.6-1.8 3.4-1.8 3.6 0 4.3 2.4 4.3 5.5v6.2ZM5.3 7.4a2.1 2.1 0 1 1 0-4.2 2.1 2.1 0 0 1 0 4.2ZM7.1 20.5H3.5V9h3.6v11.5ZM22.2 0H1.8C.8 0 0 .8 0 1.7v20.6c0 .9.8 1.7 1.8 1.7h20.4c1 0 1.8-.8 1.8-1.7V1.7C24 .8 23.2 0 22.2 0Z" />
    </svg>
  );
}

const LABEL: Record<string, { text: string; Mark: () => JSX.Element }> = {
  google: { text: "Continue with Google", Mark: GoogleMark },
  linkedin: { text: "Continue with LinkedIn", Mark: LinkedInMark },
};

/** #41 one-click sign in. Hidden until the keys are added on the server. */
export function OAuthButtons({ next }: { next?: string | null }) {
  const [providers, setProviders] = useState<string[]>([]);
  useEffect(() => { securityApi.providers().then((r) => setProviders(r.providers)).catch(() => undefined); }, []);
  if (!providers.length) return null;
  return (
    <div className="space-y-3">
      {providers.filter((p) => LABEL[p]).map((p) => {
        const { text, Mark } = LABEL[p]!;
        return (
          <a key={p} href={oauthStartUrl(p, next)} className="btn btn-outline w-full gap-2 bg-white/5">
            <Mark /> {text}
          </a>
        );
      })}
      <div className="flex items-center gap-3 text-xs text-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
      </div>
    </div>
  );
}
