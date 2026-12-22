"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "framer-motion";

/** Turns off movement for people who ask their device for reduced motion. */
export function MotionSettings({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
