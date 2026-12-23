/** Firestore rejects `undefined` anywhere in a document, so drop those keys from plain JSON data. */
export function toFirestoreData<T>(data: T): T {
  return JSON.parse(JSON.stringify(data)) as T;
}

/** Firestore holds at most 1 MiB per document. A little is kept free for its own use. */
export const MAX_STORED_SIZE = 1_000_000;

const bytes = (text: string) => new TextEncoder().encode(text).length + 1;

/** How much room plain JSON data takes in Firestore, following its published size rules. */
export function storedSize(value: unknown): number {
  if (typeof value === "string") return bytes(value);
  if (typeof value === "number") return 8;
  if (Array.isArray(value)) return value.reduce<number>((total, item) => total + storedSize(item), 0);
  if (value && typeof value === "object") return Object.entries(value).reduce((total, [key, item]) => total + bytes(key) + storedSize(item), 32);
  return 1;
}

export class DesignTooBigError extends Error {
  constructor() {
    super("This design is too big to save. Remove a floor or some furniture, then try again.");
  }
}
