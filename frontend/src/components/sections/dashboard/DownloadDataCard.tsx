import { Download } from "lucide-react";
import { apiUrl } from "@/lib/api";
import { Card } from "@/components/ui/Card";

/** #51 Download my data. */
export function DownloadDataCard() {
  return (
    <Card>
      <h2 className="font-heading text-base font-semibold text-white">Download my data</h2>
      <p className="mt-1 text-sm text-muted">
        One file with everything the site keeps about your account: profile, career sections, saved jobs, applications and uploaded file names.
      </p>
      <a href={apiUrl("/users/me/export")} className="btn btn-outline btn-sm mt-4" download>
        <Download aria-hidden="true" className="h-4 w-4" /> Download (JSON)
      </a>
    </Card>
  );
}
