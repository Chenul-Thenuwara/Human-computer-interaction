"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { motion, Variants } from "framer-motion";
import { Heart, Search } from "lucide-react";
import { fetchFurnitureFromDB } from "@/lib/furniture";
import type { FurnitureItem } from "@/lib/design-context";
import { categoriesIn, categoryLabel } from "@/lib/catalog";
import { forBrowsing, groupOf, GROUPS, loadLibrary, searchItems, type BuiltInLibrary, type Group } from "@/lib/library";
import { useUserSettings } from "@/lib/user-settings";
import { useSiteContent } from "@/lib/site-content-context";
import { FurnitureCard } from "@/components/FurnitureCard";
import { GalleryTabs } from "@/components/GalleryTabs";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const PAGE = 48;

export default function GalleryPage() {
  const { content } = useSiteContent();
  const [searchQuery, setSearchQuery] = useState("");
  const [store, setStore] = useState<FurnitureItem[] | null>(null);
  const [library, setLibrary] = useState<BuiltInLibrary | null>(null);
  const [problems, setProblems] = useState({ store: false, library: false });
  const [group, setGroup] = useState<Group | null>(null);
  const [category, setCategory] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [liked, setLiked] = useState(false);
  const { favourites } = useUserSettings().settings;

  useEffect(() => {
    let active = true;
    fetchFurnitureFromDB()
      .then(items => { if (active) setStore(items); })
      .catch(error => {
        console.error("Error fetching furniture:", error);
        if (active) { setStore([]); setProblems(before => ({ ...before, store: true })); }
      });
    loadLibrary()
      .then(loaded => { if (active) setLibrary(loaded); })
      .catch(error => {
        console.error("Error loading the built-in library:", error);
        if (active) setProblems(before => ({ ...before, library: true }));
      });
    return () => { active = false; };
  }, []);

  const loading = !store || (!library && !problems.library);
  const failed = problems.store && problems.library;

  // The admin's own names for categories win over the built-in ones
  const categories = useMemo(() => {
    const own = new Set(content.categories.map(({ id }) => id));
    return [...content.categories, ...(library?.categories ?? []).filter(({ id }) => !own.has(id))];
  }, [content.categories, library]);
  const everything = useMemo(() => {
    const outside = new Set(library?.categories.filter(item => item.outside).map(({ id }) => id));
    return [...(store ?? []), ...forBrowsing(library?.items ?? [])].map(item => ({ item, group: groupOf(item, outside) }));
  }, [store, library]);
  const groups = (Object.keys(GROUPS) as Group[]).map(id => ({ id, count: everything.filter(entry => entry.group === id).length })).filter(({ count }) => count > 0);
  const inGroup = useMemo(() => everything.filter(entry => !group || entry.group === group).map(({ item }) => item), [everything, group]);
  const kinds = useMemo(() => categoriesIn(inGroup, categories), [inGroup, categories]);

  const query = useDeferredValue(searchQuery);
  const found = useMemo(
    () => searchItems(liked ? inGroup.filter(item => favourites.includes(item.id) && (!category || item.type === category)) : category ? inGroup.filter(item => item.type === category) : inGroup, query, type => categoryLabel(type, categories)),
    [inGroup, category, query, categories, liked, favourites],
  );
  const choose = (next: Group | null) => { setGroup(next); setCategory(""); setShown(PAGE); };

  // Animation variants
  const fadeUp: Variants = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: "easeOut" } }
  };

  const staggerContainer: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  return (
    <div className="min-h-screen relative text-white selection:bg-peach selection:text-pine">
      {/* Decorative gradient orbs for ambient lighting */}
      <div className="fixed top-0 left-0 w-[600px] h-[600px] bg-primary/15 rounded-full blur-3xl pointer-events-none z-0"></div>
      <div className="fixed bottom-0 right-0 w-[500px] h-[500px] bg-peach/10 rounded-full blur-3xl pointer-events-none z-0"></div>

      {/* Navigation Header */}
      <SiteHeader />

      {/* Main Gallery Content */}
      <main className="relative z-10 max-w-[87.5rem] mx-auto px-4 sm:px-8 md:px-12 py-8 md:py-12">
        {/* Page Title & Intro */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={staggerContainer}
          className="text-center mb-10 space-y-6"
        >
          <div className="space-y-4">
            <motion.h1 variants={fadeUp} className="text-5xl md:text-7xl font-medium tracking-tight" style={{ fontFamily: "var(--font-italiana)" }}>
              Our Collection
            </motion.h1>
            <motion.p variants={fadeUp} className="text-lg md:text-xl text-white/70 max-w-2xl mx-auto font-light">
              Furniture, ornaments, lights and garden pieces you can place in your home.
            </motion.p>
          </div>

          <motion.div variants={fadeUp}>
            <GalleryTabs current="/gallery" />
          </motion.div>

          {/* Search Bar */}
          <motion.div variants={fadeUp} className="max-w-md mx-auto relative">
            <div className="relative group">
              <div className="absolute inset-y-0 left-4 z-10 flex items-center pointer-events-none text-white/75 group-focus-within:text-peach transition-colors">
                <Search className="h-5 w-5" />
              </div>
              <Input
                type="search"
                aria-label="Search furniture"
                placeholder="Search furniture, categories..."
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setShown(PAGE); }}
                className="w-full pl-12 pr-4 py-6 bg-white/5 border-white/20 text-white placeholder:text-white/70 rounded-full backdrop-blur-md focus-visible:ring-1 focus-visible:ring-peach/50 focus-visible:border-peach/50 transition-all hover:bg-white/10 text-base"
              />
            </div>
          </motion.div>

          {everything.length > 0 && (
            <div className="space-y-4">
              <div role="group" aria-label="Filter by group" className="flex flex-wrap justify-center gap-2">
                {[{ id: null, label: "All", count: everything.length }, ...groups.map(({ id, count }) => ({ id, label: GROUPS[id], count }))].map(({ id, label, count }) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={group === id}
                    onClick={() => choose(id)}
                    className={`min-h-11 px-4 py-2 rounded-full border text-sm transition-colors ${group === id ? "bg-sage border-sage text-night font-medium" : "border-white/20 text-white/80 hover:bg-white/10"}`}
                  >
                    {label} ({count.toLocaleString("en-US")})
                  </button>
                ))}
                <button
                  type="button" aria-pressed={liked} onClick={() => { setLiked(!liked); setShown(PAGE); }}
                  className={`flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors ${liked ? "border-peach bg-peach font-medium text-pine" : "border-white/20 text-white/80 hover:bg-white/10"}`}
                >
                  <Heart className="size-4" aria-hidden /> My favourites ({favourites.length})
                </button>
              </div>
              <select
                aria-label="Category" value={category} onChange={e => { setCategory(e.target.value); setShown(PAGE); }}
                className="h-11 w-full max-w-xs rounded-full border border-white/20 bg-moss px-4 text-sm text-white"
              >
                <option value="">All categories</option>
                {kinds.map(({ type, label, count }) => <option key={type} value={type}>{label} ({count})</option>)}
              </select>
            </div>
          )}
        </motion.div>

        {!loading && !failed && (problems.store || problems.library) && (
          <p role="alert" className="mb-6 text-center text-sm text-amber-200">{problems.store ? "Our own picks" : "The built-in library"} couldn&apos;t be loaded, so some items are missing.</p>
        )}
        {!loading && <p role="status" className="mb-4 text-sm text-white/75">{found.length.toLocaleString("en-US")} {found.length === 1 ? "item" : "items"}</p>}

        {/* Furniture Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-8 pb-10">
          {loading ? (
            <div role="status" className="col-span-full py-20 text-center text-white/75">Loading furniture...</div>
          ) : failed ? (
            <div role="alert" className="col-span-full py-20 text-center space-y-4">
              <p className="text-white/80">The furniture couldn&apos;t be loaded.</p>
              <Button variant="outline" className="rounded-full border-white/20" onClick={() => window.location.reload()}>Try again</Button>
            </div>
          ) : found.length > 0 ? (
            found.slice(0, shown).map(item => <FurnitureCard key={item.id} item={item} categories={categories} />)
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="col-span-full py-20 text-center flex flex-col items-center justify-center space-y-4"
            >
              <div className="p-4 rounded-full bg-white/5 border border-white/10 text-white/75">
                <Search className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-medium text-white" style={{ fontFamily: "var(--font-italiana)" }}>No items found</h3>
              <p className="text-white/75 max-w-sm">
                We couldn&apos;t find anything{liked && " in your favourites"}{searchQuery && <> matching &quot;{searchQuery}&quot;</>}{category && ` in ${categoryLabel(category, categories)}`}. {liked && !favourites.length ? "Press the heart on a piece to keep it here." : "Try another search or category."}
              </p>
              <Button
                variant="outline"
                onClick={() => { setSearchQuery(""); setLiked(false); choose(null); }}
                className="mt-4 rounded-full border-white/20 text-white hover:bg-white/10"
              >
                Clear filters
              </Button>
            </motion.div>
          )}
        </div>
        {!loading && found.length > shown && (
          <div className="pb-20 text-center">
            <Button variant="outline" className="h-12 rounded-full border-white/20 px-8" onClick={() => setShown(count => count + PAGE)}>Show more</Button>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
