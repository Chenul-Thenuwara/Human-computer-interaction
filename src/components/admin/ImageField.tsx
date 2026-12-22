"use client";

import { useState } from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { uploadProblem } from "@/lib/catalog";
import { uploadFile } from "@/lib/upload";

/** Uploads a photo straight away and hands back its address. */
export function ImageField({ label, value, onChange }: { label: string; value: string; onChange: (url: string) => void }) {
  const [uploading, setUploading] = useState(false);
  /** The address of a photo that didn't load */
  const [broken, setBroken] = useState<string | null>(null);

  const upload = async (file: File) => {
    const problem = uploadProblem(file, "image");
    if (problem) return void toast.error(problem);
    setUploading(true);
    try {
      onChange(await uploadFile(file, "site"));
    } catch (error) {
      console.error("Error uploading photo:", error);
      toast.error("The photo wasn't uploaded. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <p className="text-sm text-white/80">{label}</p>
      <div className="flex items-center gap-3 rounded-xl border border-white/20 bg-black/20 p-3">
        {value && value === broken ? (
          <div className="grid size-16 shrink-0 place-items-center rounded-lg bg-white/5 text-center text-xs text-amber-200">Can&apos;t be shown</div>
        ) : value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" onError={() => setBroken(value)} className="size-16 shrink-0 rounded-lg object-cover" />
        ) : (
          <div className="grid size-16 shrink-0 place-items-center rounded-lg bg-white/5 text-center text-xs text-white/70">No photo</div>
        )}
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-white/20 px-3 text-sm hover:bg-white/10 focus-within:ring-2 focus-within:ring-[#f3b5a1]">
            <Upload className="size-4" aria-hidden />
            {uploading ? "Uploading…" : value ? "Replace" : "Upload"}
            <span className="sr-only">{label}</span>
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={uploading}
              onChange={e => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void upload(file);
              }}
            />
          </label>
          {value && (
            <button type="button" onClick={() => onChange("")} aria-label={`Remove ${label}`} className="min-h-10 rounded-lg px-3 text-sm text-red-300 hover:bg-red-500/10">
              Remove
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
