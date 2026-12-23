import { getStorage } from "firebase-admin/storage";
import { getAdminAuth, getAdminDb } from "./firebase-admin";

export class OpenRequestsError extends Error {}

/**
 * Removes a person and everything that is theirs, for good.
 * A designer's finished designs are handed to the customers they were made for, so nobody loses a home they were given.
 * With `leaveOpen`, open requests are declined for them. Otherwise a designer has to finish or decline those first.
 */
export async function deleteAccount(uid: string, { leaveOpen = false } = {}) {
  const db = getAdminDb();
  const find = (collection: string, field: string, value = uid) => db.collection(collection).where(field, "==", value).get();
  const now = new Date().toISOString();

  const received = await find("design_requests", "designerId");
  const open = received.docs.filter(entry => ["pending", "in_progress", "changes"].includes(entry.data().status));
  if (open.length && !leaveOpen) throw new OpenRequestsError();
  for (const entry of open) await entry.ref.update({ status: "declined", declineReason: "This designer is no longer available.", updatedAt: now, statusAt: now });

  const given = new Set<string>();
  for (const entry of received.docs) {
    const { status, designId, userId } = entry.data();
    if (!["completed", "approved"].includes(status) || !designId || !userId || userId === uid) continue;
    const design = db.collection("designs").doc(designId);
    if ((await design.get()).data()?.userId !== uid) continue;
    await design.update({ userId });
    given.add(designId);
  }

  const [designs, links, shared, requests, tasks, sets] = await Promise.all([find("designs", "userId"), find("design_links", "ownerId"), find("showcase", "designerId"), find("design_requests", "userId"), find("todos", "userId"), find("room_sets", "userId")]);
  for (const design of designs.docs) {
    await db.collection("showcase").doc(design.id).delete();
    await db.recursiveDelete(design.ref);
  }
  // Public copies carry the person's name
  await Promise.all([...links.docs, ...shared.docs, ...tasks.docs, ...sets.docs].map(entry => entry.ref.delete()));
  await Promise.all([...given].map(id => db.collection("showcase").doc(id).delete()));

  // Designers keep the designs they made for this customer, without anything about the customer
  for (const request of requests.docs) {
    const { designId, designerId } = request.data();
    const design = designId ? db.collection("designs").doc(designId) : null;
    const made = (await design?.get())?.data();
    if (design && made && made.userId === designerId) {
      const { FieldValue } = await import("firebase-admin/firestore");
      await design.update({ customerName: "", specialNotes: FieldValue.delete(), requestId: FieldValue.delete(), isLocked: FieldValue.delete() });
    }
    await db.recursiveDelete(request.ref);
  }

  await Promise.all(["user_settings", "designer_profiles"].map(collection => db.collection(collection).doc(uid).delete()));
  const bucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  if (bucket) {
    // A photo that stays behind must not keep the account from going
    await Promise.all(["profile-photos", "request-photos"].map(folder => getStorage().bucket(bucket).deleteFiles({ prefix: `${folder}/${uid}_` }).catch(error => console.error(`Could not delete the photos in ${folder}:`, error))));
  }

  await db.collection("users").doc(uid).delete();
  try {
    await getAdminAuth().deleteUser(uid);
  } catch (error) {
    // A profile can outlive its login account
    if ((error as { code?: string }).code !== "auth/user-not-found") throw error;
  }
}
