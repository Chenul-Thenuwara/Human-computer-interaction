import { collection, deleteDoc, deleteField, doc, getDocs, orderBy, query, updateDoc } from "firebase/firestore";
import type { ContactMessage } from "./contact";
import { db } from "./firebase";

export interface InboxMessage extends ContactMessage { id: string; createdAt: string; answeredAt?: string; answeredBy?: string }

export async function fetchInbox(): Promise<InboxMessage[]> {
  const found = await getDocs(query(collection(db, "contact_messages"), orderBy("createdAt", "desc")));
  return found.docs.map(entry => ({ ...(entry.data() as Omit<InboxMessage, "id">), id: entry.id }));
}
export const markAnswered = (id: string, by: string | null) =>
  updateDoc(doc(db, "contact_messages", id), by ? { answeredAt: new Date().toISOString(), answeredBy: by } : { answeredAt: deleteField(), answeredBy: deleteField() });
export const removeMessage = (id: string) => deleteDoc(doc(db, "contact_messages", id));

/** An email that answers a message, with what they wrote below it. */
export const replyAddress = ({ email, name, subject, message }: ContactMessage) =>
  `mailto:${encodeURIComponent(email).replace("%40", "@")}?subject=${encodeURIComponent(`Re: ${subject || "Your message"}`)}&body=${encodeURIComponent(`Hello ${name},\n\n\n\n> ${message.slice(0, 1200).replace(/\n/g, "\n> ")}`)}`;
