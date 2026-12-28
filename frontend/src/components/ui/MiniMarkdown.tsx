import { Fragment, type ReactNode } from "react";

/** A tiny, safe markdown renderer (no HTML from the text is ever injected):
 *  ## headings, - lists, 1. lists, **bold**, *italic*, `code`, ```code blocks```, [links](https://...). */
export function MiniMarkdown({ text }: { text: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  const out: ReactNode[] = [];
  let i = 0;
  let key = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (line.startsWith("```")) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !(lines[i] ?? "").startsWith("```")) code.push(lines[i++] ?? "");
      i++;
      out.push(<pre key={key++}><code>{code.join("\n")}</code></pre>);
      continue;
    }
    const h = /^(#{2,3})\s+(.*)$/.exec(line);
    if (h) {
      const Tag = h[1] === "##" ? "h2" : "h3";
      out.push(<Tag key={key++}>{inline(h[2] ?? "")}</Tag>);
      i++;
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i] ?? "")) items.push((lines[i++] ?? "").replace(/^\s*([-*]|\d+\.)\s+/, ""));
      const List = ordered ? "ol" : "ul";
      out.push(<List key={key++}>{items.map((t, n) => <li key={n}>{inline(t)}</li>)}</List>);
      continue;
    }
    if (!line.trim()) {
      i++;
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && (lines[i] ?? "").trim() && !/^(#{2,3}\s|```|\s*([-*]|\d+\.)\s)/.test(lines[i] ?? "")) para.push(lines[i++] ?? "");
    out.push(<p key={key++}>{inline(para.join(" "))}</p>);
  }
  return <div className="prose-body">{out}</div>;
}

const TOKEN = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;

function inline(text: string): ReactNode {
  const parts = text.split(TOKEN);
  return parts.map((p, n) => {
    if (p.startsWith("**") && p.endsWith("**")) return <strong key={n}>{p.slice(2, -2)}</strong>;
    if (p.startsWith("`") && p.endsWith("`")) return <code key={n}>{p.slice(1, -1)}</code>;
    if (p.startsWith("*") && p.endsWith("*") && p.length > 2) return <em key={n}>{p.slice(1, -1)}</em>;
    const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(p);
    if (link) return <a key={n} href={link[2]} target="_blank" rel="noreferrer nofollow">{link[1]}</a>;
    return <Fragment key={n}>{p}</Fragment>;
  });
}
