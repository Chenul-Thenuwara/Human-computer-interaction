/** Firestore rejects `undefined` anywhere in a document, so drop those keys from plain JSON data. */
export function toFirestoreData<T>(data: T): T {
  return JSON.parse(JSON.stringify(data)) as T;
}
