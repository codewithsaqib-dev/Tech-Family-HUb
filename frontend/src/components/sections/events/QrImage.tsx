"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function QrImage({ value, label, size = 200 }: { value: string; label: string; size?: number }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    QRCode.toDataURL(value, { margin: 1, width: size * 2 }).then(setSrc).catch(() => setSrc(null));
  }, [value, size]);
  if (!src) return null;
  // eslint-disable-next-line @next/next/no-img-element -- generated QR data URL
  return <img src={src} alt={label} width={size} height={size} className="rounded-tile bg-snow p-2" />;
}
