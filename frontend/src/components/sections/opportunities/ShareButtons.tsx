"use client";

import { useState } from "react";
import { Check, Facebook, Link2, Linkedin, MessageCircle } from "lucide-react";

/** #31: share a job page straight to WhatsApp, Facebook or LinkedIn, or copy its link. */
export function ShareButtons({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const text = `${title} | Verified on Tech Family Hub`;
  const links = [
    {
      label: "WhatsApp",
      icon: MessageCircle,
      href: `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`,
    },
    {
      label: "Facebook",
      icon: Facebook,
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    },
    {
      label: "LinkedIn",
      icon: Linkedin,
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
    },
  ];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link:", url);
    }
  };

  return (
    <div
      className="flex flex-wrap gap-2"
      role="group"
      aria-label="Share this opportunity"
    >
      {links.map(({ label, icon: Icon, href }) => (
        <a
          key={label}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-outline btn-sm"
        >
          <Icon aria-hidden="true" className="h-4 w-4" />
          {label}
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      ))}
      <button
        type="button"
        onClick={() => void copy()}
        className="btn btn-outline btn-sm"
        aria-live="polite"
      >
        {copied ? (
          <Check aria-hidden="true" className="h-4 w-4" />
        ) : (
          <Link2 aria-hidden="true" className="h-4 w-4" />
        )}
        {copied ? "Link copied" : "Copy link"}
      </button>
    </div>
  );
}
