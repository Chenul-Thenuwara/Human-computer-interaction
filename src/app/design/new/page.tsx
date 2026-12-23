"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useDesign, Design, RoomData } from "@/lib/design-context";
import { useAuth } from "@/lib/auth-context";
import { Spinner } from "@/components/ui/notice";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Layout2D } from "@/components/design/Layout2D";
import { Visualization3D } from "@/components/design/Visualization3D";
import { FloorPicker } from "@/components/design/FloorPicker";
import { RoomTabs } from "@/components/design/RoomTabs";
import { HelpButton } from "@/components/help/HelpButton";
import { MoreMenu } from "@/components/design/MoreMenu";
import { EstimateButton, EstimateDialog } from "@/components/design/EstimateButton";
import { DesignMessages } from "@/components/dashboard/RequestMessages";
import { UndoButtons } from "@/components/design/UndoButtons";
import { Field, fieldClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { ArrowLeft, Calculator, History, Save, Layout, Box, LogOut, Pencil, Send } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { db } from "@/lib/firebase";
import { tellOther } from "@/lib/request-news";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import type { DesignRequest, MessageAbout } from "@/types/design";
import { RequestBrief } from "@/components/design/RequestBrief";
import { useRequest } from "@/lib/request-messages";
import { acceptRequest, isClosed, isSent, newStatus, requestRooms } from "@/lib/requests";
import { signInAddress } from "@/lib/after-sign-in";
import { GUEST, readDraft, writeDraft } from "@/lib/design-draft";
import { isStored, useAutosave } from "@/lib/use-autosave";
import { DesignTooBigError } from "@/lib/firestore-data";
import { confirmLeaving } from "@/lib/use-open-editor";
import { copyExample } from "@/lib/examples";
import { findItem } from "@/lib/find-item";
import { StarterPicker } from "@/components/design/StarterPicker";
import { VersionsButton, VersionsDialog } from "@/components/design/VersionsButton";
import { loadStarters, starterDesign } from "@/lib/room-sets";
import { contentOf, keepVersion, type Version } from "@/lib/versions";
import { copyDesign, emptyRoom, newDesign, tryPiece, UNTITLED } from "@/lib/new-design";

const ImportPlan = dynamic(() => import("@/components/design/plan-import/ImportPlan").then(module => module.ImportPlan), { ssr: false });

const reportFailure = (error: unknown) => {
  console.error("Error saving design:", error);
  toast.error(error instanceof DesignTooBigError ? error.message : "Your design wasn't saved. Check your connection and try again.");
};

export default function DesignStudioPage() {
  const router = useRouter();
  // Always work with 'new' for now, or existing context
  const { currentDesign, setCurrentDesign, savedAt, isDirty, saveDesign, updateDesign, setActiveRoomId, setSelectedItem } = useDesign();
  const { user, loading, logout, isDesigner } = useAuth();
  // Anyone can design. An account is only needed to save
  const uid = user?.uid ?? GUEST;
  const [activeTab, setActiveTab] = useState("2d");
  
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);
  const [joining, setJoining] = useState(false);
  /** Opened from the menu on phones */
  const [windowOpen, setWindowOpen] = useState<"estimate" | "versions" | null>(null);
  /** Asking which room it is, or opening a plan instead */
  const [choosing, setChoosing] = useState<boolean | "import">(false);
  const [tempDesignName, setTempDesignName] = useState("");
  const [tempCustomerName, setTempCustomerName] = useState("");
  const [saving, setSaving] = useState(false);
  const leaving = useRef(false);

  useEffect(() => {
    if (currentDesign || loading || leaving.current) return;
    if (!user && new URLSearchParams(window.location.search).get("requestId")) return router.replace(signInAddress(window.location.pathname + window.location.search));
    let cancelled = false;

    const initializeDesign = async () => {
      const open = (design: Design, lastSaved: string | null) => {
        if (!cancelled) setCurrentDesign(design, lastSaved);
      };

      const params = new URLSearchParams(window.location.search);
      const requestId = params.get("requestId");
      const exampleId = params.get("example");
      const itemId = params.get("item");
      const copyId = params.get("copy"), starterId = params.get("starter");

      // Pick up where the user left off after a refresh
      const draft = readDraft(uid);
      if (draft) {
        const hasUnsavedChanges = draft.design.updatedAt !== draft.savedAt;
        const askedForAnother = !!(requestId || exampleId || itemId || copyId || starterId) && draft.source !== window.location.search && !(requestId && draft.design.requestId === requestId);
        if (askedForAnother ? hasUnsavedChanges && !confirmLeaving(draft.design) : hasUnsavedChanges || !requestId) {
          open(draft.design, draft.savedAt);
          if (hasUnsavedChanges && !askedForAnother) toast.info("Your unsaved changes were restored");
          return;
        }
      }

      if (exampleId) {
        try {
          const copy = await copyExample(exampleId);
          open(copy, copy.updatedAt);
          return;
        } catch (error) {
          console.error("Error opening example:", error);
          if (cancelled) return;
          toast.error("This example couldn't be opened, so you have an empty design.");
        }
      }

      if (copyId) {
        try {
          const found = await getDoc(doc(db, "designs", copyId));
          if (!found.exists()) throw new Error("The design is gone");
          const design = found.data() as Design;
          const versionId = params.get("version");
          const version = versionId ? (await getDoc(doc(db, "designs", copyId, "versions", versionId))).data() as Version | undefined : undefined;
          const copy = copyDesign(version ? { ...design, ...contentOf(version) } : design);
          open(copy, copy.updatedAt);
          return;
        } catch (error) {
          console.error("Error copying the design:", error);
          if (cancelled) return;
          toast.error("This design couldn't be copied, so you have an empty one.");
        }
      }

      if (starterId) {
        const starter = (await loadStarters().catch(() => [])).find(({ id }) => id === starterId);
        if (cancelled) return;
        if (starter) {
          const design = starterDesign(starter);
          open(design, design.updatedAt);
          return;
        }
      }

      if (itemId) {
        const found = await findItem(itemId).catch(error => { console.error("Error opening the piece:", error); return null; });
        if (cancelled) return;
        if (found) {
          const design = newDesign(tryPiece(found.item, found.outside));
          open(design, design.updatedAt);
          return;
        }
        toast.error("This piece couldn't be opened, so you have an empty design.");
      }

      let finalRooms: RoomData[] = [emptyRoom()];
      let customerName = "";
      let specialNotes = "";
      let surroundings: Pick<Design, "roof" | "outdoor"> = {};

      if (requestId) {
        try {
          const docRef = doc(db, "design_requests", requestId);
          const docSnap = await getDoc(docRef);
          
          if (docSnap.exists()) {
            const requestData = docSnap.data() as DesignRequest;

            // Continue the design already started for this request
            if (requestData.designId) {
              const designSnap = await getDoc(doc(db, "designs", requestData.designId));
              if (designSnap.exists()) {
                const design = { ...(designSnap.data() as Design), id: designSnap.id };
                open(design, design.updatedAt);
                return;
              }
            }
            
            const theirs = requestRooms(requestData);
            if (theirs.length) finalRooms = theirs;
            surroundings = { roof: requestData.roof ?? undefined, outdoor: requestData.outdoor ?? undefined };
            customerName = requestData.customerName || "";
            specialNotes = requestData.specialNotes || "";

            // If it's the first time opening it, update status to in_progress
            if (requestData.status === "pending") {
               await acceptRequest(requestId, "");
            }
          } else {
            throw new Error("Design request not found");
          }
        } catch (error) {
          console.error("Error fetching request:", error);
          if (!cancelled) {
            toast.error("This request couldn't be opened. Please try again.");
            router.push("/dashboard");
          }
          return;
        }
      }

      const design = newDesign({
        rooms: finalRooms,
        // Links the finished design back to the request. The customer's measurements are locked
        ...(requestId && { requestId, isLocked: true, name: `${customerName || "Customer"}'s home`, customerName, specialNotes, customerRooms: finalRooms.map(({ id }) => id), ...surroundings }),
      });
      open(design, design.updatedAt);
      if (!cancelled && !requestId && !itemId && !exampleId && !copyId) setChoosing(true);
    };

    initializeDesign();
    return () => { cancelled = true; };
  }, [currentDesign, setCurrentDesign, user, uid, loading, router]);

  useEffect(() => {
    if (loading || !currentDesign) return;
    const timer = setTimeout(() => writeDraft({ uid, design: currentDesign, savedAt, source: window.location.search }), 300);
    return () => clearTimeout(timer);
  }, [uid, loading, currentDesign, savedAt]);

  useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  const stored = isStored(currentDesign, savedAt);
  const requestId = user ? currentDesign?.requestId : undefined;
  const request = useRequest(requestId);
  /** Being answered with this design. Cancelled and deleted requests leave an ordinary design behind. */
  const answering = !!requestId && request !== null && !(request && isClosed(request));
  // The customer looks at the stored design, so once it is sent, new work waits until it is sent again
  const waitsForSending = answering && (!request || isSent(request));
  const autosave = useAutosave({ design: currentDesign, savedAt, enabled: !!user && !saving && !waitsForSending, save: saveDesign });

  /** Saves what can be saved without asking, and otherwise asks whether to leave it behind. */
  const settleBeforeLeaving = async () => {
    if (isDirty && stored && !waitsForSending && currentDesign) {
      try {
        await saveDesign(currentDesign);
        return true;
      } catch (error) {
        console.error("Error saving design:", error);
      }
    }
    return confirmLeaving(isDirty ? currentDesign : null);
  };

  const handleBack = async () => {
    if (!await settleBeforeLeaving()) return;
    leaving.current = true;
    setCurrentDesign(null);
    router.push(user ? "/dashboard" : "/");
  };

  /** Signing in happens on another page. The design waits in this tab, and saving goes on afterwards. */
  const join = (page: "/signup" | "/login") => {
    if (!currentDesign) return;
    writeDraft({ uid, design: currentDesign, savedAt, source: window.location.search });
    leaving.current = true;
    router.push(`${page}?next=${encodeURIComponent("/design/new?save=1")}`);
  };

  const askForName = () => {
    if (!currentDesign || saving) return;
    if (!user) return setJoining(true);
    setTempDesignName(currentDesign.name === UNTITLED ? "" : currentDesign.name);
    setTempCustomerName(currentDesign.customerName || "");
    setIsSaveDialogOpen(true);
  };

  /** Only the first save asks for a name */
  const handleSave = async () => {
    if (!currentDesign || saving) return;
    if (!user || !stored || waitsForSending) return askForName();
    setSaving(true);
    try {
      await saveDesign(currentDesign);
      toast.success("Your design was saved");
    } catch (error) {
      reportFailure(error);
    } finally {
      setSaving(false);
    }
  };

  const confirmSave = async (markComplete = false) => {
    if (!currentDesign || saving) return;

    if (!tempDesignName.trim()) {
      toast.error("Please enter a design name");
      return;
    }

    if (isDesigner && !tempCustomerName.trim()) {
      toast.error("Please enter a customer name");
      return;
    }

    const updatedDesign = {
      ...currentDesign,
      name: tempDesignName.trim(),
      customerName: isDesigner ? tempCustomerName.trim() : (user?.displayName || user?.email?.split('@')[0] || ""),
    };
    
    setSaving(true);
    try {
      await saveDesign(updatedDesign);

      // Link back to request if we have one
      const reqId = updatedDesign.requestId;
      if (reqId && answering) {
         try {
           await updateDoc(doc(db, "design_requests", reqId), {
              updatedAt: new Date().toISOString(),
              ...(markComplete && newStatus("completed")),
              designId: updatedDesign.id,
           });
           if (markComplete) void keepVersion(updatedDesign, `Sent on ${new Date().toLocaleDateString(undefined, { dateStyle: "medium" })}`, true).catch(error => console.warn("No version was kept:", error));
           const emailed = markComplete && await tellOther(reqId, "ready");
           toast.success(emailed ? "Saved. Your customer can see the design now, and an email is on its way to them." : markComplete ? "Saved. Your customer can see the design now." : "Saved. From now on your changes are saved by themselves. Press Finish when it is ready for your customer.");
         } catch (error) {
           console.error("Error updating request:", error);
           toast.error("The design was saved, but the customer's request wasn't updated. Please save again.");
         }
      } else {
         toast.success(stored ? "Your design was saved" : "Saved. From now on your changes are saved by themselves.");
      }
      
      setIsSaveDialogOpen(false);
    } catch (error) {
      reportFailure(error);
    } finally {
      setSaving(false);
    }
  };

  /** Opens the room or piece a message is about */
  const showPin = ({ roomId, itemId }: MessageAbout) => {
    const room = currentDesign?.rooms.find(({ id }) => id === roomId);
    if (!room) return void toast.info("That room isn't in the design any more.");
    if (itemId && !room.furniture.some(({ id }) => id === itemId)) toast.info("That piece isn't in the design any more.");
    setActiveRoomId(roomId);
    setSelectedItem(itemId ?? null);
    setActiveTab("2d");
  };

  const handleLogout = async () => {
    if (await settleBeforeLeaving()) await logout();
  };

  // Someone who signed in to save comes back here to give the design a name
  const nameAfterSignIn = useEffectEvent(() => {
    if (new URLSearchParams(window.location.search).get("save") !== "1") return;
    window.history.replaceState(null, "", window.location.pathname);
    askForName();
  });
  const opened = !!currentDesign && !!user;
  useEffect(() => {
    if (!opened) return;
    const timer = setTimeout(nameAfterSignIn);
    return () => clearTimeout(timer);
  }, [opened]);

  // Ctrl+S saves, as in any other editor
  const save = useEffectEvent(() => void handleSave());
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== "s") return;
      e.preventDefault();
      save();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!currentDesign) {
    return (
      <div className="grid min-h-dvh place-items-center"><Spinner label="Opening the design editor" /></div>
    );
  }

  return (
      <div className="flex h-dvh flex-col overflow-hidden bg-moss text-white">
        <header className="flex shrink-0 items-center gap-2 border-b border-white/15 bg-forest px-2 py-2 sm:px-4">
          <Button variant="ghost" onClick={handleBack} aria-label={user ? "Back to dashboard" : "Back to the home page"} className="h-11 px-3">
            <ArrowLeft aria-hidden /> <span className="hidden sm:inline">{user ? "Dashboard" : "Home"}</span>
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg">
              <button type="button" onClick={askForName} title="Change the name" className="group relative flex max-w-full items-center gap-2 rounded after:absolute after:-inset-y-2 after:inset-x-0 hover:text-peach">
                <span className="truncate">{currentDesign.name}</span><Pencil className="size-3.5 shrink-0 text-white/60 group-hover:text-peach max-sm:hidden" aria-hidden /><span className="sr-only">Change the name</span>
              </button>
            </h1>
            <p role="status" className="truncate text-sm text-white/75">
              {saving || autosave === "saving" ? "Saving…" : waitsForSending && request ? isDirty ? "Your customer doesn't see these changes yet" : request.status === "approved" ? "Your customer loves it" : "Sent to your customer" : isDirty && autosave === "failed" ? "Couldn't save, trying again" : isDirty ? stored ? "Saving soon…" : "Unsaved changes" : stored ? "All changes saved" : "Not saved yet"}{currentDesign.customerName && ` · For ${currentDesign.customerName}`}
            </p>
          </div>
          <UndoButtons className="max-sm:hidden" />
          <DesignMessages request={request} uid={user?.uid} design={currentDesign} onShow={showPin} />
          {user && stored && <VersionsButton design={currentDesign} forCustomer={answering} className="max-sm:hidden" />}
          <EstimateButton design={currentDesign} budget={request?.budget} onChange={rooms => updateDesign({ rooms })} className="max-sm:hidden" />
          <MoreMenu actions={[
            { label: "Cost estimate", icon: Calculator, run: () => setWindowOpen("estimate") },
            ...(user && stored ? [{ label: "Versions", icon: History, run: () => setWindowOpen("versions") }] : []),
            ...(user ? [{ label: "Sign out", icon: LogOut, run: () => void handleLogout() }] : []),
          ]} />
          {user && (
            <Button variant="ghost" onClick={handleLogout} aria-label="Sign out" className="hidden h-11 px-3 sm:inline-flex">
              <LogOut aria-hidden /> <span className="hidden xl:inline">Sign out</span>
            </Button>
          )}
          {answering && stored
            ? <Button data-tour="save" onClick={askForName} className="h-11 px-4"><Send aria-hidden /> <span className="max-sm:sr-only">{waitsForSending && request ? "Send again" : "Finish"}</span></Button>
            : <Button data-tour="save" onClick={handleSave} disabled={saving} className="h-11 px-4"><Save aria-hidden /> Save</Button>}
        </header>

        {request && <RequestBrief request={request} design={currentDesign} />}
        <main className="flex min-h-0 flex-1 flex-col">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex min-h-0 flex-1 flex-col">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-forest px-2 py-2 sm:px-4">
              <FloorPicker />
              <RoomTabs withOutside />
              <HelpButton place="editor" tour={activeTab === "3d" ? "view" : "editor"} className="max-sm:px-0" />
              <TabsList data-tour="views" className="h-11 gap-1 bg-black/25 max-sm:flex-1">
                {[{ value: "2d", label: "2D plan", icon: Layout }, { value: "3d", label: "3D view", icon: Box }].map(({ value, label, icon: Icon }) => (
                  <TabsTrigger key={value} value={value} className="relative h-full flex-1 gap-2 px-2 text-white/85 after:absolute after:-inset-y-1 after:inset-x-0 sm:px-5 data-[state=active]:bg-sage data-[state=active]:text-night">
                    <Icon className="size-4 max-sm:hidden" aria-hidden /> {label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            <TabsContent value="2d" className="m-0 min-h-0 flex-1"><Layout2D /></TabsContent>
            <TabsContent value="3d" className="relative m-0 min-h-0 flex-1"><Visualization3D onCover={cover => updateDesign({ cover })} /></TabsContent>
          </Tabs>
        </main>

        {windowOpen === "estimate" && <EstimateDialog design={currentDesign} budget={request?.budget} onChange={rooms => updateDesign({ rooms })} onClose={() => setWindowOpen(null)} />}
        {windowOpen === "versions" && <VersionsDialog design={currentDesign} forCustomer={answering} onClose={() => setWindowOpen(null)} />}
        {choosing === true && (
          <StarterPicker
            onPick={starter => { const design = starterDesign(starter); setCurrentDesign(design); setActiveRoomId(design.rooms[0].id); setChoosing(false); }}
            onImport={() => setChoosing("import")} onClose={() => setChoosing(false)}
          />
        )}
        {choosing === "import" && <ImportPlan onClose={() => setChoosing(false)} />}
        {joining && (
          <Modal title="Keep this design" description="Create a free account to save your design, open it on any device and share it. Everything you made comes with you." onClose={() => setJoining(false)}>
            <div className="mt-6 grid gap-3">
              <Button size="lg" className="h-12" onClick={() => join("/signup")}>Create a free account</Button>
              <Button size="lg" variant="outline" className="h-12" onClick={() => join("/login")}>I already have an account</Button>
              <Button size="lg" variant="ghost" onClick={() => setJoining(false)}>Not now</Button>
            </div>
            <p className="mt-4 text-sm text-white/75">Your design stays here while this tab is open. See our <Link href="/privacy" target="_blank" className="underline underline-offset-4 hover:text-peach">privacy page</Link> for what we keep.</p>
          </Modal>
        )}
        {isSaveDialogOpen && (
          <Modal title={answering && waitsForSending && request ? "Send the new version?" : answering && stored ? "Is it ready?" : stored ? "Rename design" : "Save design"} onClose={() => setIsSaveDialogOpen(false)} busy={saving}>
            <form onSubmit={(e) => { e.preventDefault(); void confirmSave(waitsForSending); }} className="mt-5 space-y-5">
              <Field label="Design name">
                <input autoFocus required maxLength={80} value={tempDesignName} onChange={(e) => setTempDesignName(e.target.value)} className={fieldClass} />
              </Field>
              {isDesigner && (
                <Field label="Customer name" hint={currentDesign.isLocked ? "Set by the customer's request." : undefined}>
                  <input required maxLength={80} value={tempCustomerName} onChange={(e) => setTempCustomerName(e.target.value)} disabled={currentDesign.isLocked && !!currentDesign.customerName} className={fieldClass} />
                </Field>
              )}
              <div className="flex flex-wrap justify-end gap-3">
                <Button type="button" variant="ghost" size="lg" onClick={() => setIsSaveDialogOpen(false)} disabled={saving}>Cancel</Button>
                {!(waitsForSending && request) && <Button type="submit" size="lg" disabled={saving} variant={answering ? "outline" : "default"}>
                  {saving ? "Saving…" : answering ? "Keep as a draft" : "Save"}
                </Button>}
                {answering && (
                  <Button type="button" size="lg" onClick={() => confirmSave(true)} disabled={saving}><Send aria-hidden /> Send to the customer</Button>
                )}
              </div>
            </form>
          </Modal>
        )}
      </div>
  );
}
