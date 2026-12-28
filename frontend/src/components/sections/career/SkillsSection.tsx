"use client";

import { useState } from "react";
import { careerApi } from "@/lib/endpoints/career";
import { errorMessage } from "@/lib/api";
import { LANGUAGE_LEVELS, SKILL_LEVELS, SUGGESTED_LANGUAGES, SUGGESTED_SKILLS } from "@/lib/career";
import type { Career, LanguageItem, LinkItem, SkillItem } from "@/types/career";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FieldsForm } from "@/components/ui/FieldsForm";
import { ListEditor, type ListRow } from "@/components/sections/career/ListEditor";

/** 35-5 skills & languages, and 35-7 extra portfolio links. */
export function SkillsSection({ career, onChange }: { career: Career; onChange: (c: Career) => void }) {
  const [skills, setSkills] = useState<ListRow[]>(career.skills);
  const [languages, setLanguages] = useState<ListRow[]>(career.languages);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    setMsg(null);
    try {
      onChange(
        await careerApi.update({
          skills: skills as SkillItem[],
          languages: languages as LanguageItem[],
        }),
      );
      setMsg({ tone: "success", text: "Saved." });
    } catch (err) {
      setMsg({ tone: "error", text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="mb-4 font-heading text-base font-semibold text-white">Digital skills</h2>
        <ListEditor id="skill" label="Skill" rows={skills} levels={SKILL_LEVELS} suggestions={SUGGESTED_SKILLS} max={40} onChange={setSkills} />
        {Object.keys(career.endorsements).length > 0 && (
          <p className="mt-3 text-xs text-muted">
            Endorsements: {Object.entries(career.endorsements).map(([k, v]) => `${k} (${v})`).join(", ")}
          </p>
        )}
      </Card>
      <Card>
        <h2 className="mb-4 font-heading text-base font-semibold text-white">Languages</h2>
        <ListEditor id="lang" label="Language" rows={languages} levels={LANGUAGE_LEVELS} levelRequired suggestions={SUGGESTED_LANGUAGES} max={10} onChange={setLanguages} />
      </Card>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <div className="flex justify-end">
        <Button onClick={save} loading={saving}>
          Save skills & languages
        </Button>
      </div>
      <Card>
        <h2 className="mb-1 font-heading text-base font-semibold text-white">More portfolio links</h2>
        <p className="mb-4 text-sm text-muted">Behance, Dribbble, Kaggle, a blog... (LinkedIn and GitHub are in Edit profile).</p>
        <LinksEditor links={career.extra_links} onSave={async (links) => onChange(await careerApi.update({ extra_links: links }))} />
      </Card>
    </div>
  );
}

function LinksEditor({ links, onSave }: { links: LinkItem[]; onSave: (l: LinkItem[]) => Promise<void> }) {
  return (
    <div className="space-y-4">
      {links.length > 0 && (
        <ul className="space-y-2">
          {links.map((l) => (
            <li key={l.url} className="flex items-center justify-between gap-3 text-sm">
              <a href={l.url} target="_blank" rel="noreferrer" className="truncate text-electric hover:underline">
                {l.label}: {l.url}
              </a>
              <Button size="sm" variant="ghost" onClick={() => onSave(links.filter((x) => x.url !== l.url))}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      {links.length < 8 && (
        <FieldsForm
          idPrefix="link"
          resetOnSuccess
          submitLabel="Add link"
          fields={[
            { name: "label", label: "Name", type: "text", required: true, max: 40, placeholder: "Behance" },
            { name: "url", label: "Link", type: "url", required: true, max: 300 },
          ]}
          onSubmit={async (p) => onSave([...links, { label: String(p.label), url: String(p.url) }])}
        />
      )}
    </div>
  );
}
