"use client";

import { useCallback, useEffect, useState } from "react";
import { collection, getDocs, onSnapshot, query, where } from "firebase/firestore";
import type { DesignRequest } from "@/types/design";
import type { Design } from "./design-context";
import { db } from "./firebase";

type Status = "loading" | "ready" | "error";
const newestFirst = (a: string, b: string) => new Date(b).getTime() - new Date(a).getTime();

/** The signed-in person's saved designs, newest first. */
export function useMyDesigns(uid: string | undefined) {
  const [designs, setDesigns] = useState<Design[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    getDocs(query(collection(db, "designs"), where("userId", "==", uid)))
      .then(snapshot => {
        if (cancelled) return;
        setDesigns(snapshot.docs.map(d => ({ ...(d.data() as Design), id: d.id })).sort((a, b) => newestFirst(a.updatedAt, b.updatedAt)));
        setStatus("ready");
      })
      .catch(error => {
        console.error("Error fetching designs:", error);
        if (!cancelled) setStatus("error");
      });
    return () => { cancelled = true; };
  }, [uid, attempt]);

  const retry = useCallback(() => { setStatus("loading"); setAttempt(n => n + 1); }, []);
  const remove = useCallback((id: string) => setDesigns(list => list.filter(design => design.id !== id)), []);
  return { designs, status, retry, remove };
}

/** Requests a customer sent, or a designer received. Updates live. */
export function useRequests(uid: string | undefined, as: "userId" | "designerId") {
  const [requests, setRequests] = useState<DesignRequest[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      query(collection(db, "design_requests"), where(as, "==", uid)),
      snapshot => {
        setRequests(snapshot.docs.map(d => ({ ...(d.data() as DesignRequest), id: d.id })).sort((a, b) => newestFirst(a.createdAt, b.createdAt)));
        setStatus("ready");
      },
      error => {
        console.error("Error fetching requests:", error);
        setStatus("error");
      },
    );
  }, [uid, as, attempt]);

  const retry = useCallback(() => { setStatus("loading"); setAttempt(n => n + 1); }, []);
  return { requests, status, retry };
}
