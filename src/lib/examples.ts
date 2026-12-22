import type { Design } from "./design-context";

/** A finished design that comes with the app, listed in public/library/examples/index.json. */
export interface Example { id: string; name: string; about: string }

const FOLDER = "/library/examples";
export const exampleImage = (id: string) => `${FOLDER}/${id}.webp`;

async function read<T>(file: string): Promise<T> {
  const response = await fetch(`${FOLDER}/${file}.json`);
  if (!response.ok) throw new Error(`Example request failed: ${response.status}`);
  return response.json() as Promise<T>;
}

export const listExamples = () => read<Example[]>("index");

/** A new design that starts as a copy of an example. */
export async function copyExample(id: string): Promise<Design> {
  if (!/^[a-z-]+$/.test(id)) throw new Error("There is no such example");
  const example = await read<Pick<Design, "name" | "rooms" | "outdoor">>(id);
  const now = new Date().toISOString();
  return { ...example, id: crypto.randomUUID(), customerName: "", createdAt: now, updatedAt: now };
}
