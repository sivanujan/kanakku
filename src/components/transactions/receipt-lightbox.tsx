"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function ReceiptLightbox({
  receiptPath,
  onClose,
}: {
  receiptPath: string | null;
  onClose: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!receiptPath) return;
    let active = true;
    const supabase = createClient();

    async function load() {
      setLoading(true);
      setError(null);
      setUrl(null);
      const { data, error: err } = await supabase.storage
        .from("receipts")
        .createSignedUrl(receiptPath!, 300);

      if (!active) return;
      setLoading(false);
      if (err || !data?.signedUrl) {
        setError(err?.message ?? "Could not load receipt");
      } else {
        setUrl(data.signedUrl);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [receiptPath]);

  useEffect(() => {
    if (!receiptPath) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [receiptPath, onClose]);

  if (!receiptPath || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Receipt preview"
        className="relative max-h-[90vh] max-w-xl w-full rounded-2xl border border-border bg-card p-3 shadow-2xl flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close receipt"
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-xl bg-black/50 text-white hover:bg-black/70"
        >
          <X className="h-4 w-4" />
        </button>

        {loading && (
          <div className="flex h-64 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}
        {error && (
          <p className="py-12 text-sm text-rose-500">{error}</p>
        )}
        {url && !loading && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={url}
            alt="Transaction receipt"
            className="max-h-[82vh] w-auto rounded-xl object-contain"
          />
        )}
      </div>
    </div>,
    document.body
  );
}
