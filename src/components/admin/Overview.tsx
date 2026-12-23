"use client";

import Link from "next/link";
import { ArrowRight, CircleCheck } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Section, Stats } from "@/components/dashboard/DashboardShell";
import { fetchLog } from "@/lib/admin-log";
import { fetchAllRequests, isLate, isUnanswered, PATIENCE, workloads } from "@/lib/admin-requests";
import { useAuth } from "@/lib/auth-context";
import { fetchInbox } from "@/lib/contact-inbox";
import { fetchDesigners } from "@/lib/designers";
import { timeAgo } from "@/lib/notices";
import { isOpen } from "@/lib/requests";
import { useLoaded } from "@/lib/use-loaded";
import { Loading } from "./parts";

const latest = () => fetchLog(6);
const load = async () => {
  const [requests, designers, inbox, log] = await Promise.all([
    fetchAllRequests(), fetchDesigners(),
    // The rest of the page is useful without these
    fetchInbox().catch(error => { console.warn("Could not load the inbox:", error); return []; }),
    latest().catch(error => { console.warn("Could not load the history:", error); return []; }),
  ]);
  return { requests, designers, inbox, log };
};
const people = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** What needs an admin's attention, on one page. */
export function Overview() {
  const { isAdmin } = useAuth();
  const { data, failed, retry } = useLoaded(load, isAdmin);
  const open = data?.requests.filter(isOpen) ?? [];
  const late = open.filter(request => isLate(request)), unanswered = open.filter(request => isUnanswered(request)), unread = data?.inbox.filter(({ answeredAt }) => !answeredAt) ?? [];
  const loads = data && workloads(data.requests), most = Math.max(4, ...[...(loads?.values() ?? [])].map(({ open: count }) => count));
  const todo = data ? [
    late.length > 0 && { href: "/admin/requests?show=late", text: `${people(late.length, "design is", "designs are")} late` },
    unanswered.length > 0 && { href: "/admin/requests?show=new", text: `${people(unanswered.length, "customer has", "customers have")} waited more than ${PATIENCE} days for an answer` },
    unread.length > 0 && { href: "/admin/messages", text: `${people(unread.length, "message", "messages")} from the contact page to answer` },
    data.designers.every(({ available }) => !available) && { href: "/admin/users", text: data.designers.length ? "No designer takes new requests right now" : "There are no designers yet. Invite the first one" },
  ].filter(item => !!item) : [];

  return (
    <AdminShell title="Overview" description="What is going on, and what needs you.">
      <Stats items={[
        { label: "Open requests", value: data ? open.length : null },
        { label: "Waiting for an answer", value: data ? open.filter(({ status }) => status === "pending").length : null },
        { label: "Late", value: data ? late.length : null },
        { label: "Messages to answer", value: data ? unread.length : null },
      ]} />
      {!data ? <Loading what="overview" failed={failed} onRetry={retry} /> : (
        <>
          <Section title="Needs you">
            {todo.length === 0 ? <p className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-5"><CircleCheck className="size-5 shrink-0 text-sage" aria-hidden /> Nothing. Everyone has been answered, and nothing is late.</p> : (
              <ul className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/5">
                {todo.map(({ href, text }) => <li key={href}><Link href={href} className="flex min-h-14 items-center justify-between gap-4 px-5 py-3 hover:bg-white/5">{text}<ArrowRight className="size-4 shrink-0 text-peach" aria-hidden /></Link></li>)}
              </ul>
            )}
          </Section>
          <div className="grid gap-8 xl:grid-cols-2">
            <Section title="How busy the designers are">
              {data.designers.length === 0 ? <p className="text-white/80">There are no designers yet.</p> : (
                <ul className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-5">
                  {data.designers.map(({ id, name, available }) => {
                    const own = loads?.get(id) ?? { open: 0, late: 0, waiting: 0 };
                    return (
                      <li key={id}>
                        <div className="flex flex-wrap justify-between gap-x-4 text-sm"><span className="break-words font-medium">{name}{!available && <span className="font-normal text-white/75"> · takes no new requests</span>}</span><span className="text-white/80">{own.open} open{own.late > 0 && <span className="text-red-200">, {own.late} late</span>}</span></div>
                        <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-black/30" aria-hidden><span className="bg-red-400" style={{ width: `${(own.late / most) * 100}%` }} /><span className="bg-sage" style={{ width: `${((own.open - own.late) / most) * 100}%` }} /></div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Section>
            <Section title="Latest changes" action={<Link href="/admin/history" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4 hover:text-peach">See all</Link>}>
              {data.log.length === 0 ? <p className="text-white/80">Changes made by admins appear here.</p> : (
                <ul className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/5 px-5">
                  {data.log.map(({ id, text, byName, at }) => <li key={id} className="py-3"><p className="break-words">{text}</p><p className="text-sm text-white/75">{byName}, {timeAgo(at)}</p></li>)}
                </ul>
              )}
            </Section>
          </div>
        </>
      )}
    </AdminShell>
  );
}
