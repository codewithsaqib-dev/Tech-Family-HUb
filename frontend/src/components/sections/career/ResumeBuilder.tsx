"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, FileType2, Globe, Printer, Save } from "lucide-react";
import { careerApi } from "@/lib/endpoints/career";
import { apiUrl, errorMessage, fileUrl } from "@/lib/api";
import { RESUME_COLORS, RESUME_SECTIONS } from "@/lib/career";
import { buildResume, DEFAULT_RESUME, resumeHtml } from "@/lib/resume";
import { cn } from "@/lib/cn";
import type { Career, ResumeSettings } from "@/types/career";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { FileField } from "@/components/ui/FileField";
import { FormField } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { Textarea } from "@/components/ui/Textarea";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { ResumePreview } from "@/components/sections/career/ResumePreview";

const SWATCH: Record<string, string> = {
  blue: "bg-blue-700", teal: "bg-teal-700", green: "bg-green-700", orange: "bg-orange-700", rose: "bg-rose-700", slate: "bg-slate-700",
};

/** 35-8: preview, style and download the resume (PDF, web page, Word). Also upload your own CV. */
export function ResumeBuilder() {
  const [career, setCareer] = useState<Career | null>(null);
  const [s, setS] = useState<Required<ResumeSettings>>(DEFAULT_RESUME);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    careerApi
      .get()
      .then((c) => {
        setCareer(c);
        setS({ ...DEFAULT_RESUME, ...c.resume_settings } as Required<ResumeSettings>);
      })
      .catch((e) => setMsg({ tone: "error", text: errorMessage(e) }));
  }, []);

  const data = useMemo(() => (career ? buildResume(career, s) : null), [career, s]);
  const set = <K extends keyof ResumeSettings>(k: K, v: ResumeSettings[K]) => setS((p) => ({ ...p, [k]: v }));

  const save = async () => {
    setSaving(true);
    setMsg(null);
    try {
      setCareer(await careerApi.update({ resume_settings: s }));
      setMsg({ tone: "success", text: "Resume settings saved." });
      return true;
    } catch (err) {
      setMsg({ tone: "error", text: errorMessage(err) });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const downloadHtml = () => {
    if (!data) return;
    const blob = new Blob([resumeHtml(data, s)], { type: "text/html" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${career?.full_name.replace(/\s+/g, "-") ?? "resume"}-resume.html`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const downloadWord = async () => {
    if (await save()) window.location.href = apiUrl("/career/resume.docx");
  };

  const printPdf = () => {
    document.body.classList.add("printing-resume");
    window.print();
    document.body.classList.remove("printing-resume");
  };

  if (!career || !data) return msg ? <Alert tone="error">{msg.text}</Alert> : <Spinner />;

  return (
    <>
      <DashboardHeader title="Resume builder" text="Built from your career profile. Change the look, then download." />
      <div className="grid gap-6 xl:grid-cols-[20rem_1fr]">
        <div className="space-y-6">
          <Card className="space-y-4">
            <FormField id="r-template" label="Template">
              <Select id="r-template" value={s.template} onChange={(e) => set("template", e.target.value as ResumeSettings["template"])}
                options={[{ value: "modern", label: "Modern" }, { value: "classic", label: "Classic" }, { value: "creative", label: "Creative" }]} />
            </FormField>
            <FormField id="r-font" label="Font style">
              <Select id="r-font" value={s.font} onChange={(e) => set("font", e.target.value as ResumeSettings["font"])}
                options={[{ value: "sans", label: "Clean (sans-serif)" }, { value: "serif", label: "Formal (serif)" }, { value: "mono", label: "Technical (mono)" }]} />
            </FormField>
            <FormField id="r-color" label="Colour" as="legend">
              <div className="flex gap-2">
                {RESUME_COLORS.map((c) => (
                  <button key={c} type="button" aria-label={c} aria-pressed={s.color === c} onClick={() => set("color", c)}
                    className={cn("h-8 w-8 rounded-full border-2", SWATCH[c], s.color === c ? "border-white" : "border-transparent")} />
                ))}
              </div>
            </FormField>
            <FormField id="r-summary" label="Summary" hint="Leave empty to use 'About me' from your profile.">
              <Textarea id="r-summary" rows={4} maxLength={1200} value={s.summary ?? ""} onChange={(e) => set("summary", e.target.value || null)} />
            </FormField>
            <FormField id="r-sections" label="Sections" as="legend">
              {RESUME_SECTIONS.map((o) => (
                <Checkbox key={o.value} id={`r-sec-${o.value}`} label={o.label} checked={s.sections.includes(o.value)}
                  onChange={(e) => set("sections", e.target.checked ? [...s.sections, o.value] : s.sections.filter((x) => x !== o.value))} />
              ))}
            </FormField>
            <FormField id="r-contact" label="Contact details" as="legend">
              <Checkbox id="r-email" label="Email" checked={s.show_email} onChange={(e) => set("show_email", e.target.checked)} />
              <Checkbox id="r-phone" label="Phone" checked={s.show_phone} onChange={(e) => set("show_phone", e.target.checked)} />
              <Checkbox id="r-address" label="Address" checked={s.show_address} onChange={(e) => set("show_address", e.target.checked)} />
            </FormField>
            {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
            <Button fullWidth onClick={save} loading={saving}><Save aria-hidden="true" className="h-4 w-4" /> Save template</Button>
          </Card>
          <Card className="space-y-2">
            <h2 className="font-heading text-sm font-semibold text-white">Download</h2>
            <Button fullWidth variant="outline" onClick={printPdf}><Printer aria-hidden="true" className="h-4 w-4" /> PDF (print / save as PDF)</Button>
            <Button fullWidth variant="outline" onClick={downloadHtml}><Globe aria-hidden="true" className="h-4 w-4" /> Web page (HTML)</Button>
            <Button fullWidth variant="outline" onClick={downloadWord}><FileType2 aria-hidden="true" className="h-4 w-4" /> Word (DOCX)</Button>
          </Card>
          <Card className="space-y-3">
            <h2 className="font-heading text-sm font-semibold text-white">Your own CV</h2>
            <p className="text-xs text-muted">Already have a CV? Upload it (PDF or Word) to show companies when you apply.</p>
            <FileField id="own-cv" kind="cv" accept="application/pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              label="Upload CV" value={career.cv_id ?? ""}
              onChange={async (id) => setCareer(await careerApi.update(id ? { cv_id: id } : { clear_cv: true }))} />
            {career.cv_id && (
              <a href={fileUrl(career.cv_id, true)} className="inline-flex items-center gap-1 text-xs text-electric hover:underline">
                <Download aria-hidden="true" className="h-3.5 w-3.5" /> Download my uploaded CV
              </a>
            )}
          </Card>
        </div>
        <div className="overflow-x-auto rounded-card bg-slate-200/10 p-4">
          <ResumePreview data={data} settings={s} />
        </div>
      </div>
    </>
  );
}
