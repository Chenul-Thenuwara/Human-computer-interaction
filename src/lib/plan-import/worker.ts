import type { Point } from "../polygon";
import { PlanFileError, type PlanDrawing, type PlanPicture } from "./drawing";
import { findRooms, type WallStyle } from "./find-rooms";
import { openPlan } from "./open-plan";
import { straighten } from "./straighten";

/** The slow work, done beside the page so it stays smooth. */
const jobs = {
  open: ({ bytes, name, page }: { bytes: Uint8Array; name: string; page: number }) => openPlan(bytes, name, page),
  straighten: ({ picture, corners, width, length }: { picture: PlanPicture; corners: Point[]; width: number; length: number }) => straighten(picture, corners, { width, length }),
  find: ({ drawing, layers, style }: { drawing: PlanDrawing; layers: string[]; style: WallStyle | "auto" }) => findRooms(drawing, layers, style),
};
export type Jobs = typeof jobs;

self.onmessage = async ({ data: { id, job, input } }: MessageEvent<{ id: number; job: keyof Jobs; input: never }>) => {
  try {
    self.postMessage({ id, result: await jobs[job](input) });
  } catch (error) {
    if (!(error instanceof PlanFileError)) console.error(error);
    self.postMessage({ id, problem: error instanceof PlanFileError ? error.message : "Something in this file can't be read. A screenshot of the plan works too." });
  }
};
