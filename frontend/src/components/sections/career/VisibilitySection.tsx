"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, ExternalLink } from "lucide-react";
import { careerApi } from "@/lib/endpoints/career";
import { errorMessage } from "@/lib/api";
import { WORK_STATUS } from "@/lib/career";
import type { Career, WorkStatus } from "@/types/career";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";

/** #54 status, #55 public link + QR, #11 directory switch. Everything is private until switched on. */
export function VisibilitySection({ career, onChange }: { career: Career; onChange: (c: Career) => void }) {
  const [username, setUsername] = useState(career.username ?? "");
  const [status, setStatus] = useState<WorkStatus>(career.work_status);
  const [isPublic, setIsPublic] = useState(career.is_public);
  const [directory, setDirectory] = useState(career.show_in_directory);
  const [qr, setQr] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const link = career.username ? `${window.location.origin}/u/${career.username}` : null;

  useEffect(() => {
    if (!link) return setQr(null);
    QRCode.toDataURL(link, { margin: 1, width: 360 }).then(setQr).catch(() => setQr(null));
  }, [link]);

  const save = async () => {
    setSaving(true);
    setMsg(null);
    try {
      onChange(
        await careerApi.update({
          username: username.trim().toLowerCase() || null,
          work_status: status,
          is_public: isPublic,
          show_in_directory: directory && isPublic,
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
      <Card className="space-y-5">
        <h2 className="font-heading text-base font-semibold text-white">Your public profile</h2>
        <FormField id="username" label="Profile link" hint="3-30 letters, numbers or hyphens, e.g. saqib-khan">
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-sm text-muted">techfamilyhub.com/u/</span>
            <Input id="username" value={username} maxLength={30} onChange={(e) => setUsername(e.target.value)} />
          </div>
        </FormField>
        <FormField id="work-status" label="Status on your profile">
          <Select id="work-status" value={status} onChange={(e) => setStatus(e.target.value as WorkStatus)} options={WORK_STATUS} />
        </FormField>
        <div>
          <Checkbox id="is-public" label="Make my profile public (anyone with the link can see it)" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
          <Checkbox id="directory" label="Show me in the members directory and Find Talent" checked={directory && isPublic} disabled={!isPublic} onChange={(e) => setDirectory(e.target.checked)} />
          <p className="field-hint">
            Public pages never show your email, phone, WhatsApp, date of birth, gender, address or uploaded documents.
          </p>
        </div>
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        <div className="flex justify-end">
          <Button onClick={save} loading={saving}>
            Save
          </Button>
        </div>
      </Card>
      {link && (
        <Card className="flex flex-wrap items-center gap-6">
          {qr && (
            // eslint-disable-next-line @next/next/no-img-element -- generated QR data URL
            <img src={qr} alt={`QR code for ${link}`} className="h-36 w-36 rounded-tile bg-snow p-2" />
          )}
          <div className="space-y-3">
            <p className="text-sm text-muted">Put this QR code on your CV or visiting card.</p>
            <p className="break-all font-medium text-white">{link}</p>
            <div className="flex flex-wrap gap-2">
              <a href={`/u/${career.username}`} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
                <ExternalLink aria-hidden="true" className="h-4 w-4" /> Open
              </a>
              {qr && (
                <a href={qr} download={`${career.username}-qr.png`} className="btn btn-outline btn-sm">
                  <Download aria-hidden="true" className="h-4 w-4" /> Download QR
                </a>
              )}
            </div>
            {!career.is_public && <p className="text-xs text-sunset">Your profile is private, so the link only works for you.</p>}
            <p className="text-xs text-muted">{career.views_7d} profile views in the last 7 days.</p>
          </div>
        </Card>
      )}
    </div>
  );
}
