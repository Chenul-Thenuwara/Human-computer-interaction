"use client";

import React, { useState } from "react";

import { motion, Variants, AnimatePresence } from "framer-motion";
import { Search } from "lucide-react";
import { fetchFurnitureFromDB } from "@/lib/furniture";
import { FurnitureItem } from "@/lib/design-context";
import { categoriesIn, categoryLabel } from "@/lib/catalog";
import { useSiteContent } from "@/lib/site-content-context";
import { FurnitureCard } from "@/components/FurnitureCard";
import { GalleryTabs } from "@/components/GalleryTabs";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function GalleryPage() {
  const { content } = useSiteContent();
  const [searchQuery, setSearchQuery] = useState("");
  const [furnitureLibrary, setFurnitureLibrary] = useState<FurnitureItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [category, setCategory] = useState<string | null>(null);

  React.useEffect(() => {
    const loadData = async () => {
      try {
        const data = await fetchFurnitureFromDB();
        setFurnitureLibrary(data);
      } catch (error) {
        console.error("Error fetching furniture:", error);
        setFailed(true);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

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

  // Filter furniture based on search query
  const filteredFurniture = furnitureLibrary.filter((item) => {
    const query = searchQuery.toLowerCase();
    if (category && item.type !== category) return false;
    return (
      item.name.toLowerCase().includes(query) ||
      categoryLabel(item.type, content.categories).toLowerCase().includes(query) ||
      (item.description ?? "").toLowerCase().includes(query)
    );
  });

  return (
    <div className="min-h-screen relative text-white selection:bg-[#f3b5a1] selection:text-[#233529]">
      {/* Decorative gradient orbs for ambient lighting */}
      <div className="fixed top-0 left-0 w-[600px] h-[600px] bg-primary/15 rounded-full blur-3xl pointer-events-none z-0"></div>
      <div className="fixed bottom-0 right-0 w-[500px] h-[500px] bg-[#f3b5a1]/10 rounded-full blur-3xl pointer-events-none z-0"></div>

      {/* Navigation Header */}
      <SiteHeader />

      {/* Main Gallery Content */}
      <main className="relative z-10 max-w-[1400px] mx-auto px-4 sm:px-8 md:px-12 py-8 md:py-12">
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
              Browse the furniture you can place in your room.
            </motion.p>
          </div>

          <motion.div variants={fadeUp}>
            <GalleryTabs current="/gallery" />
          </motion.div>

          {/* Search Bar */}
          <motion.div variants={fadeUp} className="max-w-md mx-auto relative">
            <div className="relative group">
              <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-white/75 group-focus-within:text-[#f3b5a1] transition-colors">
                <Search className="h-5 w-5" />
              </div>
              <Input
                type="search"
                aria-label="Search furniture"
                placeholder="Search furniture, categories..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-6 bg-white/5 border-white/20 text-white placeholder:text-white/70 rounded-full backdrop-blur-md focus-visible:ring-1 focus-visible:ring-[#f3b5a1]/50 focus-visible:border-[#f3b5a1]/50 transition-all hover:bg-white/10 text-base"
              />
            </div>
          </motion.div>

          {furnitureLibrary.length > 0 && (
            <div role="group" aria-label="Filter by category" className="flex flex-wrap justify-center gap-2">
              {[{ type: null, label: "All", count: furnitureLibrary.length }, ...categoriesIn(furnitureLibrary, content.categories)].map(({ type, label, count }) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={category === type}
                  onClick={() => setCategory(type)}
                  className={`px-4 py-2 rounded-full border text-sm transition-colors ${category === type ? "bg-[#f3b5a1] border-[#f3b5a1] text-[#233529] font-medium" : "border-white/20 text-white/80 hover:bg-white/10"}`}
                >
                  {label} ({count})
                </button>
              ))}
            </div>
          )}
        </motion.div>

        {/* Furniture Grid */}
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-8 pb-20"
        >
          {loading ? (
            <div className="col-span-full py-20 text-center text-white/75">Loading furniture...</div>
          ) : failed ? (
            <div role="alert" className="col-span-full py-20 text-center space-y-4">
              <p className="text-white/80">The furniture couldn&apos;t be loaded.</p>
              <Button variant="outline" className="rounded-full border-white/20" onClick={() => window.location.reload()}>Try again</Button>
            </div>
          ) : furnitureLibrary.length === 0 ? (
            <p className="col-span-full py-20 text-center text-white/70">Our collection is being prepared. Please check back soon.</p>
          ) : filteredFurniture.length > 0 ? (
            <AnimatePresence>
              {filteredFurniture.map(item => (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.4 }}
                  className="h-full"
                >
                  <FurnitureCard item={item} catalog={furnitureLibrary} />
                </motion.div>
              ))}
            </AnimatePresence>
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
                We couldn&apos;t find anything{searchQuery && <> matching &quot;{searchQuery}&quot;</>}{category && ` in ${categoryLabel(category, content.categories)}`}. Try another search or category.
              </p>
              <Button
                variant="outline"
                onClick={() => { setSearchQuery(""); setCategory(null); }}
                className="mt-4 rounded-full border-white/20 text-white hover:bg-white/10"
              >
                Clear filters
              </Button>
            </motion.div>
          )}
        </motion.div>
      </main>
    </div>
  );
}
