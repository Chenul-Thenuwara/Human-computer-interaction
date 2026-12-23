import type { DesignRequest } from "@/types/design";

export interface Notice {
  id: string;
  request: DesignRequest;
  kind: "status" | "message";
  /** When it happened */
  at: string;
  text: string;
}

/** What a change of status means to the person who didn't make it. */
function statusNews({ status, customerName }: DesignRequest, designer: boolean, designerName: string): string | null {
  const customer = customerName || "A customer";
  if (designer) {
    if (status === "pending") return `${customer} asked you for a design`;
    if (status === "changes") return `${customer} asked for changes`;
    if (status === "approved") return `${customer} loves the design`;
    return status === "cancelled" ? `${customer} cancelled the request` : null;
  }
  if (status === "in_progress") return `${designerName} started on your design`;
  if (status === "completed") return "Your design is ready";
  return status === "declined" ? `${designerName} can't take your request` : null;
}

/** News about someone's requests, newest first. It is worked out from the requests, so nothing has to be stored for it. */
export function noticesFrom(requests: DesignRequest[], uid: string, designerName: (id: string) => string = () => "Your designer"): Notice[] {
  return requests.flatMap(request => {
    const designer = request.designerId === uid;
    const news: Notice[] = [];
    const text = statusNews(request, designer, designerName(request.designerId));
    const at = request.status === "pending" ? request.assignedAt ?? request.createdAt : request.statusAt ?? request.updatedAt;
    if (text) news.push({ id: `${request.id}-${request.status}`, request, kind: "status", at, text });
    if (request.assignedAt && (request.status !== "pending" || !designer)) {
      news.push({ id: `${request.id}-assigned`, request, kind: "status", at: request.assignedAt, text: designer ? `${request.customerName || "A customer"}'s request is now yours` : `${designerName(request.designerId)} is your new designer` });
    }
    // Asking for changes is a message too, and doesn't need telling twice
    if (request.lastMessageAt && request.lastMessageBy && request.lastMessageBy !== uid && !(designer && request.status === "changes" && request.lastMessageAt === request.statusAt)) {
      news.push({ id: `${request.id}-message`, request, kind: "message", at: request.lastMessageAt, text: `${designer ? request.customerName || "Your customer" : designerName(request.designerId)} wrote to you` });
    }
    return news;
  }).sort((a, b) => b.at.localeCompare(a.at));
}

export const isUnseen = ({ at }: Pick<Notice, "at">, seenAt: string | undefined) => at > (seenAt ?? "");

const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [["day", 86_400_000], ["hour", 3_600_000], ["minute", 60_000]];

/** "2 hours ago", or the date when it is more than a week ago. */
export function timeAgo(at: string, now = Date.now()): string {
  const passed = now - new Date(at).getTime();
  if (!Number.isFinite(passed)) return "";
  if (passed > 7 * 86_400_000) return new Date(at).toLocaleDateString(undefined, { dateStyle: "medium" });
  const [unit, length] = STEPS.find(([, size]) => passed >= size) ?? [];
  return unit && length ? new Intl.RelativeTimeFormat(undefined, { numeric: "auto" }).format(-Math.floor(passed / length), unit) : "just now";
}
