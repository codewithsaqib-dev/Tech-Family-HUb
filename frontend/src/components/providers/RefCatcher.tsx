"use client";

import { useEffect } from "react";

/** #45 keeps the invite code from ?ref=... until the visitor signs up. */
export function RefCatcher() {
  useEffect(() => {
    try {
      const ref = new URLSearchParams(window.location.search).get("ref");
      if (ref) window.sessionStorage.setItem("thf_ref", ref.slice(0, 40));
    } catch {
      /* storage blocked: the code is still read from the URL at sign-up */
    }
  }, []);
  return null;
}
