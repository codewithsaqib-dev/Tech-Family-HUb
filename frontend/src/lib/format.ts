const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "2027-01-15" or an ISO timestamp → "15 Jan 2027". */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "";
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`)
    : new Date(value);
  return Number.isNaN(d.getTime()) ? value : dateFmt.format(d);
}

/** Apply links can be a URL or an email address. */
export function applyHref(link: string): string {
  return /^https?:\/\//i.test(link) ? link : `mailto:${link}`;
}

export function downloadText(
  filename: string,
  text: string,
  mime = "text/csv",
): void {
  const url = URL.createObjectURL(
    new Blob([text], { type: `${mime};charset=utf-8` }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** "https://www.example.com/x" → "www.example.com"; falls back to the raw text. */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}
