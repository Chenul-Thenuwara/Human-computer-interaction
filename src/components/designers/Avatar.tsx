import { cn } from "@/components/ui/utils";

/** Someone's photo, or the first letter of their name. */
export function Avatar({ name, photoURL, className = "size-12 text-xl" }: { name: string; photoURL?: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- photos also come from Google accounts, whose addresses vary
  if (photoURL) return <img src={photoURL} alt="" referrerPolicy="no-referrer" className={cn("shrink-0 rounded-full object-cover", className)} />;
  return <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-full bg-sage text-night", className)}>{(name[0] ?? "?").toUpperCase()}</span>;
}
