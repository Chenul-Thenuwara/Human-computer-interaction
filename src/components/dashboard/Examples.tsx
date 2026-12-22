"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useDesign } from "@/lib/design-context";
import { exampleImage, listExamples, type Example } from "@/lib/examples";
import { Section } from "./DashboardShell";

/** Finished designs to open and change. Left out when they can't be loaded, as nothing depends on them. */
export function Examples() {
  const router = useRouter();
  const { setCurrentDesign } = useDesign();
  const [examples, setExamples] = useState<Example[]>([]);

  useEffect(() => {
    let cancelled = false;
    listExamples().then(found => { if (!cancelled) setExamples(found); }).catch(error => console.error("Error loading examples:", error));
    return () => { cancelled = true; };
  }, []);

  if (examples.length === 0) return null;

  const open = (id: string) => {
    setCurrentDesign(null);
    router.push(`/design/new?example=${id}`);
  };

  return (
    <Section title="Start from an example">
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {examples.map(({ id, name, about }) => (
          <li key={id} className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/5">
            <Image src={exampleImage(id)} alt="" width={3840} height={2160} quality={85} sizes="(max-width: 640px) 100vw, 28rem" className="aspect-video w-full object-cover" />
            <div className="flex flex-1 flex-col gap-4 p-5">
              <div className="flex-1">
                <h3 className="text-lg">{name}</h3>
                <p className="text-sm text-white/80">{about}</p>
              </div>
              <Button variant="outline" className="h-11 w-full" aria-label={`Open a copy of ${name}`} onClick={() => open(id)}>Open a copy</Button>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
