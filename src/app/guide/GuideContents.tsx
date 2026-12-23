"use client";

import Image from "next/image";
import { useState } from "react";
import { Search } from "lucide-react";
import { Controls, TopicSteps } from "@/components/help/TopicSteps";
import { Button } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/field";
import { searchGuide } from "@/lib/guide";
import { GUIDE_PICTURES } from "@/lib/guide-pictures";

/** The whole guide, with a search and a list of what is in it. */
export function GuideContents() {
  const [query, setQuery] = useState("");
  const groups = searchGuide(query);
  const found = groups.reduce((sum, { topics }) => sum + topics.length, 0);

  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[17rem_1fr] lg:gap-16">
      <div className="space-y-5 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:self-start lg:overflow-y-auto lg:pb-4 lg:pr-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-white/70" aria-hidden />
          <input type="search" aria-label="Search the guide" placeholder="Search" value={query} onChange={e => setQuery(e.target.value)} className={`${fieldClass} pl-11`} />
        </div>
        <p role="status" className={query.trim() ? "text-sm text-white/75" : "sr-only"}>{query.trim() && `${found} ${found === 1 ? "topic" : "topics"} found`}</p>
        <nav aria-label="Guide topics" className="hidden space-y-5 lg:block">
          {groups.map(group => (
            <div key={group.id}>
              <p className="text-peach">{group.title}</p>
              <ul>{group.topics.map(({ id, title }) => <li key={id}><a href={`#${id}`} className="flex min-h-9 items-center text-white/80 hover:text-white hover:underline">{title}</a></li>)}</ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="min-w-0 space-y-16">
        {found === 0 && (
          <div className="space-y-4 rounded-2xl border border-dashed border-white/20 px-6 py-12 text-center">
            <p className="text-white/80">Nothing in the guide matches “{query}”.</p>
            <Button variant="outline" onClick={() => setQuery("")}>Show everything</Button>
          </div>
        )}
        {groups.map(group => (
          <section key={group.id} aria-labelledby={`group-${group.id}`} className="space-y-8">
            <h2 id={`group-${group.id}`} className="border-b border-white/15 pb-3 text-3xl sm:text-4xl">{group.title}</h2>
            {group.topics.map(topic => {
              const picture = topic.picture && GUIDE_PICTURES[topic.picture];
              return (
                <article key={topic.id} id={topic.id} className={`grid scroll-mt-6 gap-6 rounded-2xl outline-offset-[1.25rem] target:outline-1 target:outline-peach/60 xl:gap-10 ${picture ? "xl:grid-cols-2" : "max-w-3xl"}`}>
                  <div className="space-y-4 text-lg text-white/90">
                    <h3 className="text-2xl text-white">{topic.title}</h3>
                    <TopicSteps topic={topic} />
                  </div>
                  {picture && <Image src={picture.src} alt={picture.alt} quality={85} placeholder="blur" sizes="(max-width: 1280px) 100vw, 36rem" className="aspect-[16/10] w-full self-start rounded-2xl border border-white/15 object-cover object-top" />}
                </article>
              );
            })}
          </section>
        ))}
        {!query.trim() && (
          <section id="controls" aria-labelledby="group-controls" className="scroll-mt-6 space-y-8">
            <h2 id="group-controls" className="border-b border-white/15 pb-3 text-3xl sm:text-4xl">Keys and gestures</h2>
            <Controls />
          </section>
        )}
      </div>
    </div>
  );
}
