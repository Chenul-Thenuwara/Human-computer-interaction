"use client";

import { MATERIALS } from "@/lib/materials";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useDesign, Design, RoomData } from "@/lib/design-context";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Layout2D } from "@/components/design/Layout2D";
import { Visualization3D } from "@/components/design/Visualization3D";
import ProtectedRoute from "@/components/ProtectedRoute";
import { RoomTabs } from "@/components/design/RoomTabs";
import { ShoppingListButton } from "@/components/design/ShoppingListButton";
import { UndoButtons } from "@/components/design/UndoButtons";
import { Field, fieldClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { ArrowLeft, Save, Layout, Box, LogOut } from "lucide-react";
import { toast } from "sonner";
import { db } from "@/lib/firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { DesignRequest } from "@/types/design";
import { clearDraft, readDraft, writeDraft } from "@/lib/design-draft";
import { copyExample } from "@/lib/examples";

export default function DesignStudioPage() {
  const router = useRouter();
  // Always work with 'new' for now, or existing context
  const { currentDesign, setCurrentDesign, saveDesign, updateDesign } = useDesign();
  const { user, logout, isDesigner } = useAuth();
  const [activeTab, setActiveTab] = useState("2d");
  
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);
  const [tempDesignName, setTempDesignName] = useState("");
  const [tempCustomerName, setTempCustomerName] = useState("");
  const [saving, setSaving] = useState(false);
  // `updatedAt` of the last saved version, used to detect unsaved changes
  const [savedAt, setSavedAt] = useState<string | null>(currentDesign?.updatedAt ?? null);
  const isDirty = !!currentDesign && currentDesign.updatedAt !== savedAt;

  useEffect(() => {
    if (currentDesign || !user) return;
    let cancelled = false;

    const initializeDesign = async () => {
      const open = (design: Design, lastSaved: string | null) => {
        if (cancelled) return;
        setSavedAt(lastSaved);
        setCurrentDesign(design);
      };

      const params = new URLSearchParams(window.location.search);
      const requestId = params.get("requestId");

      // Pick up where the user left off after a refresh
      const draft = readDraft(user.uid);
      if (draft) {
        const hasUnsavedChanges = draft.design.updatedAt !== draft.savedAt;
        if (!requestId || (draft.design.requestId === requestId && hasUnsavedChanges)) {
          open(draft.design, draft.savedAt);
          if (hasUnsavedChanges) toast.info("Your unsaved changes were restored");
          return;
        }
      }

      const exampleId = params.get("example");
      if (exampleId) {
        try {
          open(await copyExample(exampleId), null);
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
               await updateDoc(docRef, { status: "in_progress" });
            }
          } else {
            throw new Error("Design request not found");
          }
        } catch (error) {
          console.error("Error fetching request:", error);
          if (!cancelled) {
            toast.error("Failed to load design request");
            router.push("/dashboard");
          }
          return;
        }
      }

      const newDesign: Design = {
        id: crypto.randomUUID(),
        name: requestId ? "Client Request" : "Untitled Design",
        customerName: customerName,
        specialNotes: specialNotes,
        isLocked: !!requestId, // Lock dimensions if it came from a request
        rooms: finalRooms,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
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
    const timer = setTimeout(() => writeDraft({ uid: user.uid, design: currentDesign, savedAt }), 300);
    return () => clearTimeout(timer);
  }, [user, currentDesign, savedAt]);

  useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  const confirmDiscard = () =>
    !isDirty || window.confirm("You have unsaved changes. Leave without saving?");

  const handleBack = () => {
    if (!confirmDiscard()) return;
    clearDraft();
    router.push("/dashboard");
  };

  const handleSave = () => {
    if (!currentDesign) return;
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
      const saved = await saveDesign(updatedDesign);
      setSavedAt(saved.updatedAt);

      // Link back to request if we have one
      const reqId = updatedDesign.requestId;
      if (reqId) {
         try {
           await updateDoc(doc(db, "design_requests", reqId), {
              ...(markComplete && { status: "completed" }),
              designId: updatedDesign.id,
              updatedAt: new Date().toISOString()
           });
           toast.success(markComplete ? "Design saved and request marked as completed!" : "Design saved. Choose Save & Complete when it is ready.");
         } catch (error) {
           console.error("Error updating request:", error);
           toast.error("Design saved, but failed to link request.");
         }
      } else {
         toast.success("Design saved successfully!");
      }
      
      setIsSaveDialogOpen(false);
    } catch (error) {
      console.error("Error saving design:", error);
      toast.error("Your design was not saved. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    if (!confirmDiscard()) return;
    try {
      await logout();
      toast.success("Logged out successfully");
      router.push("/login");
    } catch (error) {
      toast.error("Failed to logout");
      console.error("Logout error:", error);
    }
  };

  if (!currentDesign) {
    return (
      <ProtectedRoute>
        <div className="flex min-h-screen items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="flex h-dvh flex-col overflow-hidden bg-[#1b2a24] text-white">
        <header className="flex shrink-0 items-center gap-2 border-b border-white/15 bg-[#10251f] px-2 py-2 sm:px-4">
          <Button variant="ghost" onClick={handleBack} aria-label="Back to dashboard" className="h-11 px-3">
            <ArrowLeft aria-hidden /> <span className="hidden sm:inline">Dashboard</span>
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg">{currentDesign.name}</h1>
            <p className="truncate text-sm text-white/75">
              {isDirty ? "Unsaved changes" : "Saved"}{currentDesign.customerName && ` · For ${currentDesign.customerName}`}
            </p>
          </div>
          <UndoButtons />
          <ShoppingListButton design={currentDesign} />
          <Button variant="ghost" onClick={handleLogout} aria-label="Log out" className="hidden h-11 px-3 sm:inline-flex">
            <LogOut aria-hidden /> <span className="hidden md:inline">Log out</span>
          </Button>
          <Button onClick={handleSave} className="h-11 px-4"><Save aria-hidden /> Save</Button>
        </header>

        <main className="flex min-h-0 flex-1 flex-col">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex min-h-0 flex-1 flex-col">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-[#10251f] px-2 py-2 sm:px-4">
              <RoomTabs withOutside />
              <TabsList className="h-11 w-full gap-1 bg-black/25 sm:w-auto">
                {[{ value: "2d", label: "2D plan", icon: Layout }, { value: "3d", label: "3D view", icon: Box }].map(({ value, label, icon: Icon }) => (
                  <TabsTrigger key={value} value={value} className="h-full flex-1 gap-2 px-5 text-white/85 data-[state=active]:bg-[#f3b5a1] data-[state=active]:text-[#233529]">
                    <Icon className="size-4" aria-hidden /> {label}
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
