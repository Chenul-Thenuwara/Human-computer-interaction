"use client";

import { useEffect, useState } from "react";
import { collection, doc, getDocs, writeBatch } from "firebase/firestore";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin/AdminShell";
import { Empty, Stats } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/notice";
import { useAuth } from "@/lib/auth-context";
import { callServer, failureText } from "@/lib/admin-api";
import { logChange } from "@/lib/admin-log";
import { db } from "@/lib/firebase";
import { InviteDesigner } from "./InviteDesigner";

type Role = "admin" | "designer" | "user";
interface Account { id: string; name: string; email: string; role: Role; joined: Date | null; active: boolean }
type Action = { kind: "role" | "status" | "delete"; account: Account };

const ROLES: { id: Role; label: string; can: string }[] = [
  { id: "user", label: "Customer", can: "Creates designs and sends requests" },
  { id: "designer", label: "Designer", can: "Also receives customers' requests" },
  { id: "admin", label: "Admin", can: "Manages users, furniture and site content" },
];
const roleLabel = (role: Role) => ROLES.find(({ id }) => id === role)?.label ?? "Customer";

const changeAccount = (id: string, method: "PATCH" | "DELETE", body?: unknown) => callServer<void>(`/api/admin/users/${encodeURIComponent(id)}`, method, body);

/** Someone who is no longer a designer shouldn't be offered to customers. */
async function changeRole({ id, name, role: before }: Account, role: Role) {
  const batch = writeBatch(db);
  batch.update(doc(db, "users", id), { role });
  if (role === "designer" || before === "designer") batch.set(doc(db, "designer_profiles", id), { hidden: role !== "designer" }, { merge: true });
  await batch.commit();
  void logChange("people", `Changed the role of ${name} from ${roleLabel(before).toLowerCase()} to ${roleLabel(role).toLowerCase()}`);
}

/** User list with role, status and delete controls. */
export function UserManagement() {
  const { user, isAdmin } = useAuth();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    getDocs(collection(db, "users"))
      .then(snapshot => {
        if (cancelled) return;
        const found = snapshot.docs.map((entry): Account => {
          const data = entry.data();
          return {
            id: entry.id,
            name: data.displayName || data.email?.split("@")[0] || "No name",
            email: data.email || "",
            role: data.role || "user",
            joined: data.createdAt?.toDate?.() ?? null,
            active: data.status !== "inactive",
          };
        });
        setAccounts(found.sort((a, b) => (b.joined?.getTime() ?? 0) - (a.joined?.getTime() ?? 0)));
        setStatus("ready");
      })
      .catch(error => {
        console.error("Error fetching users:", error);
        if (!cancelled) setStatus("error");
      });
    return () => { cancelled = true; };
  }, [isAdmin, attempt]);

  const run = async (work: () => Promise<void>, update: (list: Account[]) => Account[], success: string) => {
    setBusy(true);
    try {
      await work();
      setAccounts(update);
      setAction(null);
      toast.success(success);
    } catch (error) {
      console.error("Error changing the account:", error);
      toast.error(failureText(error));
    } finally {
      setBusy(false);
    }
  };

  const change = (id: string, changes: Partial<Account>) => (list: Account[]) => list.map(account => (account.id === id ? { ...account, ...changes } : account));
  const ready = status === "ready";
  const wanted = search.trim().toLowerCase();
  const shown = accounts.filter(({ name, email, role }) => `${name} ${email} ${roleLabel(role)}`.toLowerCase().includes(wanted));

  return (
    <AdminShell title="Users" description="Who can use Prism, and what they can do." action={<Button size="lg" className="h-12" onClick={() => setInviting(true)}><UserPlus aria-hidden /> Invite a designer</Button>}>
      <Stats items={[
        { label: "Users", value: ready ? accounts.length : null },
        { label: "Active", value: ready ? accounts.filter(account => account.active).length : null },
        { label: "Designers", value: ready ? accounts.filter(account => account.role === "designer").length : null },
        { label: "Admins", value: ready ? accounts.filter(account => account.role === "admin").length : null },
      ]} />
      {status === "loading" && <Spinner label="Loading users" />}
      {status === "error" && <Empty action={<Button variant="outline" onClick={() => { setStatus("loading"); setAttempt(n => n + 1); }}>Try again</Button>}>The users couldn&apos;t be loaded.</Empty>}
      {ready && (
        <>
          <input type="search" aria-label="Search users" placeholder="Search by name, email or role" value={search} onChange={e => setSearch(e.target.value)} className={`${fieldClass} max-w-md`} />
          {shown.length === 0 ? <Empty>No users found.</Empty> : (
            <ul className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/5">
              {shown.map(account => {
                const self = account.id === user?.uid;
                return (
                  <li key={account.id} className="flex flex-col gap-4 p-4 sm:p-5 xl:flex-row xl:items-center">
                    <div className="min-w-0 flex-1">
                      <h2 className="break-words text-lg">{account.name}{self && <span className="text-sm text-white/75"> (you)</span>}</h2>
                      <p className="break-all text-sm text-white/80">{account.email}</p>
                    </div>
                    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm xl:w-80">
                      <span className="font-medium text-peach">{roleLabel(account.role)}</span>
                      <span className={account.active ? "text-mist" : "text-red-300"}>{account.active ? "Active" : "Deactivated"}</span>
                      {account.joined && <span className="text-white/75">Joined {account.joined.toLocaleDateString(undefined, { dateStyle: "medium" })}</span>}
                    </p>
                    {self ? <span className="hidden xl:block xl:w-80" /> : (
                      <div className="flex flex-wrap gap-2 xl:w-80 xl:justify-end">
                        <Button variant="outline" className="h-11" aria-label={`Change the role of ${account.name}`} onClick={() => setAction({ kind: "role", account })}>Change role</Button>
                        <Button variant="outline" className="h-11" aria-label={`${account.active ? "Deactivate" : "Activate"} ${account.name}`} onClick={() => setAction({ kind: "status", account })}>{account.active ? "Deactivate" : "Activate"}</Button>
                        <Button variant="ghost" className="h-11 text-red-300 hover:bg-red-500/10 hover:text-red-200" aria-label={`Delete ${account.name}`} onClick={() => setAction({ kind: "delete", account })}>Delete</Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {inviting && <InviteDesigner onClose={() => setInviting(false)} />}
      {action?.kind === "role" && (
        <Modal title={`Change ${action.account.name}'s role`} onClose={() => setAction(null)} busy={busy}>
          <div className="mt-6 space-y-3">
            {ROLES.map(({ id, label, can }) => (
              <button
                key={id} type="button" disabled={busy || action.account.role === id}
                onClick={() => run(() => changeRole(action.account, id), change(action.account.id, { role: id }), `${action.account.name} is now ${id === "admin" ? "an admin" : `a ${label.toLowerCase()}`}`)}
                className="block w-full rounded-xl border border-white/20 p-4 text-left hover:bg-white/10 disabled:border-peach disabled:bg-white/5"
              >
                <span className="block font-medium">{label}{action.account.role === id && " (current)"}</span>
                <span className="block text-sm text-white/80">{can}</span>
              </button>
            ))}
            <div className="flex justify-end pt-2"><Button variant="ghost" size="lg" onClick={() => setAction(null)} disabled={busy}>Cancel</Button></div>
          </div>
        </Modal>
      )}
      {action?.kind === "status" && (
        <Modal
          title={`${action.account.active ? "Deactivate" : "Activate"} ${action.account.name}?`}
          description={action.account.active ? "They won't be able to sign in until you activate them again. Their designs are kept." : "They'll be able to sign in again."}
          onClose={() => setAction(null)} busy={busy}
        >
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="ghost" size="lg" onClick={() => setAction(null)} disabled={busy}>Cancel</Button>
            <Button size="lg" disabled={busy} onClick={() => {
              const { id, active, name } = action.account;
              void run(() => changeAccount(id, "PATCH", { status: active ? "inactive" : "active" }), change(id, { active: !active }), `${name} was ${active ? "deactivated" : "activated"}`);
            }}>{busy ? "Saving…" : action.account.active ? "Deactivate" : "Activate"}</Button>
          </div>
        </Modal>
      )}
      {action?.kind === "delete" && (
        <Modal title={`Delete ${action.account.name}?`} description={`Their account, designs and requests are deleted for good. ${action.account.role === "designer" ? "Finished designs are handed to their customers, and open requests are declined. " : ""}This can't be undone. To only stop them signing in, deactivate them instead.`} onClose={() => setAction(null)} busy={busy}>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="ghost" size="lg" onClick={() => setAction(null)} disabled={busy}>Cancel</Button>
            <Button variant="destructive" size="lg" disabled={busy} onClick={() => {
              const { id, name } = action.account;
              void run(() => changeAccount(id, "DELETE"), list => list.filter(account => account.id !== id), `${name} was deleted`);
            }}>{busy ? "Deleting…" : "Delete"}</Button>
          </div>
        </Modal>
      )}
    </AdminShell>
  );
}
