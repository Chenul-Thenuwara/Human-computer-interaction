import type { ReactNode } from "react";

export function Notice({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-xl border px-4 py-3 text-sm ${tone === "error" ? "border-red-400/40 bg-red-500/15 text-red-100" : "border-[#9fbda9]/40 bg-[#9fbda9]/15 text-[#dcebe0]"}`}
    >
      {children}
    </p>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="grid min-h-48 place-items-center">
      <div className="size-9 animate-spin rounded-full border-2 border-white/20 border-t-[#f3b5a1]" />
    </div>
  );
}
