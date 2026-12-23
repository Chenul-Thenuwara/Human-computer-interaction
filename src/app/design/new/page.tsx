"use client";

import { MATERIALS } from "@/lib/materials";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useDesign, Design, RoomData } from "@/lib/design-context";
import { useAuth } from "@/lib/auth-context";
import { Spinner } from "@/components/ui/notice";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Layout2D } from "@/components/design/Layout2D";
import { Visualization3D } from "@/components/design/Visualization3D";
import ProtectedRoute from "@/components/ProtectedRoute";
import { FloorPicker } from "@/components/design/FloorPicker";
import { RoomTabs } from "@/components/design/RoomTabs";
import { HelpButton } from "@/components/help/HelpButton";
import { EstimateButton } from "@/components/design/EstimateButton";
import { DesignMessages } from "@/components/dashboard/RequestMessages";
import { UndoButtons } from "@/components/design/UndoButtons";
import { Field, fieldClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { ArrowLeft, Save, Layout, Box, LogOut } from "lucide-react";
import { toast } from "sonner";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { DesignRequest } from "@/types/design";
import { readDraft, writeDraft } from "@/lib/design-draft";
import { DesignTooBigError } from "@/lib/firestore-data";
import { confirmLeaving } from "@/lib/use-open-editor";
import { copyExample } from "@/lib/examples";

/** Tells the customer by email that their design is ready. The design is already saved, so a failure is only noted. */
async function emailCustomer(requestId: string): Promise<boolean> {
  try {
    const token = await auth.currentUser?.getIdToken();
    const response = await fetch(`/api/requests/${encodeURIComponent(requestId)}/ready`, { method: "POST", headers: { Authorization: `Bearer ${token}` } });
    return response.ok && !!(await response.json()).emailed;
  } catch (error) {
    console.warn("The customer wasn't emailed:", error);
    return false;
  }
}

export default function DesignStudioPage() {
  const router = useRouter();
  // Always work with 'new' for now, or existing context
  const { currentDesign, setCurrentDesign, savedAt, isDirty, saveDesign, updateDesign } = useDesign();
  const { user, logout, isDesigner } = useAuth();
  const [activeTab, setActiveTab] = useState("2d");
  
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);
  const [tempDesignName, setTempDesignName] = useState("");
  const [tempCustomerName, setTempCustomerName] = useState("");
  const [saving, setSaving] = useState(false);
  const leaving = useRef(false);

  useEffect(() => {
    if (currentDesign || !user || leaving.current) return;
    let cancelled = false;

    const initializeDesign = async () => {
      const open = (design: Design, lastSaved: string | null) => {
        if (!cancelled) setCurrentDesign(design, lastSaved);
      };

      const params = new URLSearchParams(window.location.search);
      const requestId = params.get("requestId");
      const exampleId = params.get("example");

      // Pick up where the user left off after a refresh
      const draft = readDraft(user.uid);
      if (draft) {
        const hasUnsavedChanges = draft.design.updatedAt !== draft.savedAt;
        const askedForAnother = !!(requestId || exampleId) && draft.source !== window.location.search && !(requestId && draft.design.requestId === requestId);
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

      let finalRooms: RoomData[] = [{
        id: 'default',
        name: 'Main Room',
        room: {
          width: 5,
          length: 4,
          height: 2.7,
          wallColor: "#EDE8DF",
          floorColor: MATERIALS.laminate_floor_02.color,
          floorMaterial: "laminate_floor_02",
        },
        furniture: [],
      }];
      let customerName = "";
      let specialNotes = "";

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
            
            // Prefer the multi-room format containing our drawn floor plan
            if (requestData.rooms && requestData.rooms.length > 0) {
               finalRooms = requestData.rooms;
            } else if (requestData.room) {
               // Fallback to legacy single-room if for some reason it's an old request
               finalRooms = [{
                  id: 'default',
                  name: 'Main Room',
                  room: {
                    width: requestData.room.width || 5,
                    length: requestData.room.length || 4,
                    height: requestData.room.height || 2.7,
                    wallColor: requestData.room.wallColor || "#354840",
                    floorColor: requestData.room.floorColor || "#D4A574",
                  },
                  furniture: []
               }];
            }
            
            customerName = requestData.customerName || "";
            specialNotes = requestData.specialNotes || "";

            // If it's the first time opening it, update status to in_progress
            if (requestData.status === "pending") {
               await updateDoc(docRef, { status: "in_progress", updatedAt: new Date().toISOString() });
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

      const now = new Date().toISOString();
      const newDesign: Design = {
        id: crypto.randomUUID(),
        name: requestId ? `${customerName || "Customer"}'s home` : "Untitled Design",
        customerName: customerName,
        specialNotes: specialNotes,
        isLocked: !!requestId, // Lock dimensions if it came from a request
        rooms: finalRooms,
        createdAt: now,
        updatedAt: now,
      };
      
      // Store the requestId in the design object itself 
      // to link the completed design back to the request.
      if (requestId) {
        newDesign.requestId = requestId;
      }
      open(newDesign, newDesign.updatedAt);
    };

    initializeDesign();
    return () => { cancelled = true; };
  }, [currentDesign, setCurrentDesign, user, router]);

  useEffect(() => {
    if (!user || !currentDesign) return;
    const timer = setTimeout(() => writeDraft({ uid: user.uid, design: currentDesign, savedAt, source: window.location.search }), 300);
    return () => clearTimeout(timer);
  }, [user, currentDesign, savedAt]);

  useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  const handleBack = () => {
    if (!confirmLeaving(isDirty ? currentDesign : null)) return;
    leaving.current = true;
    setCurrentDesign(null);
    router.push("/dashboard");
  };

  const handleSave = () => {
    if (!currentDesign || saving) return;
    setTempDesignName(currentDesign.name === "Untitled Design" ? "" : currentDesign.name);
    setTempCustomerName(currentDesign.customerName || "");
    setIsSaveDialogOpen(true);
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
      if (reqId) {
         try {
           await updateDoc(doc(db, "design_requests", reqId), {
              ...(markComplete && { status: "completed" }),
              designId: updatedDesign.id,
              updatedAt: new Date().toISOString()
           });
           const emailed = markComplete && await emailCustomer(reqId);
           toast.success(emailed ? "Saved. Your customer can see the design now, and an email is on its way to them." : markComplete ? "Saved. Your customer can see the design now." : "Saved. Choose “Save and complete” when it is ready for your customer.");
         } catch (error) {
           console.error("Error updating request:", error);
           toast.error("The design was saved, but the customer's request wasn't updated. Please save again.");
         }
      } else {
         toast.success("Your design was saved");
      }
      
      setIsSaveDialogOpen(false);
    } catch (error) {
      console.error("Error saving design:", error);
      toast.error(error instanceof DesignTooBigError ? error.message : "Your design wasn't saved. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    if (confirmLeaving(isDirty ? currentDesign : null)) await logout();
  };

  // Ctrl+S saves, as in any other editor
  const save = useEffectEvent(handleSave);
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
      <ProtectedRoute>
        <div className="grid min-h-dvh place-items-center"><Spinner label="Opening the design editor" /></div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="flex h-dvh flex-col overflow-hidden bg-moss text-white">
        <header className="flex shrink-0 items-center gap-2 border-b border-white/15 bg-forest px-2 py-2 sm:px-4">
          <Button variant="ghost" onClick={handleBack} aria-label="Back to dashboard" className="h-11 px-3">
            <ArrowLeft aria-hidden /> <span className="hidden sm:inline">Dashboard</span>
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg">{currentDesign.name}</h1>
            <p className="truncate text-sm text-white/75">
              {isDirty ? "Unsaved changes" : currentDesign.createdAt === currentDesign.updatedAt ? "Not saved yet" : "Saved"}{currentDesign.customerName && ` · For ${currentDesign.customerName}`}
            </p>
          </div>
          <UndoButtons />
          <DesignMessages requestId={currentDesign.requestId} uid={user?.uid} />
          <EstimateButton design={currentDesign} />
          <Button variant="ghost" onClick={handleLogout} aria-label="Sign out" className="hidden h-11 px-3 sm:inline-flex">
            <LogOut aria-hidden /> <span className="hidden md:inline">Sign out</span>
          </Button>
          <Button data-tour="save" onClick={handleSave} className="h-11 px-4"><Save aria-hidden /> Save</Button>
        </header>

        <main className="flex min-h-0 flex-1 flex-col">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex min-h-0 flex-1 flex-col">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-forest px-2 py-2 sm:px-4">
              <FloorPicker />
              <RoomTabs withOutside />
              <HelpButton place="editor" tour={activeTab === "3d" ? "view" : "editor"} className="max-sm:px-0" />
              <TabsList data-tour="views" className="h-11 gap-1 bg-black/25 max-sm:flex-1">
                {[{ value: "2d", label: "2D plan", icon: Layout }, { value: "3d", label: "3D view", icon: Box }].map(({ value, label, icon: Icon }) => (
                  <TabsTrigger key={value} value={value} className="h-full flex-1 gap-2 px-2 text-white/85 sm:px-5 data-[state=active]:bg-sage data-[state=active]:text-night">
                    <Icon className="size-4 max-sm:hidden" aria-hidden /> {label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            <TabsContent value="2d" className="m-0 min-h-0 flex-1"><Layout2D /></TabsContent>
            <TabsContent value="3d" className="relative m-0 min-h-0 flex-1"><Visualization3D onCover={cover => updateDesign({ cover })} /></TabsContent>
          </Tabs>
        </main>

        {isSaveDialogOpen && (
          <Modal title="Save design" onClose={() => setIsSaveDialogOpen(false)} busy={saving}>
            <form onSubmit={(e) => { e.preventDefault(); void confirmSave(); }} className="mt-5 space-y-5">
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
                <Button type="submit" size="lg" disabled={saving} variant={currentDesign.requestId ? "outline" : "default"}>
                  {saving ? "Saving…" : currentDesign.requestId ? "Save draft" : "Save"}
                </Button>
                {currentDesign.requestId && (
                  <Button type="button" size="lg" onClick={() => confirmSave(true)} disabled={saving}>Save and complete</Button>
                )}
              </div>
            </form>
          </Modal>
        )}
      </div>
    </ProtectedRoute>
  );
}
