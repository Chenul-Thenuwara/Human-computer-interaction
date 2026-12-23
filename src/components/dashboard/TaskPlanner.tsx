"use client";

import { useEffect, useState, type FormEvent } from "react";
import { addDoc, collection, deleteDoc, doc, onSnapshot, query, updateDoc, where } from "firebase/firestore";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/field";
import { db } from "@/lib/firebase";
import { dayKey as dateKey, deadline } from "@/lib/requests";
import type { DesignRequest } from "@/types/design";

interface Todo { id: string; userId: string; date: string; text: string; completed: boolean; createdAt: string }

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The designer's own tasks, with the days that `requests` are due. */
export function TaskPlanner({ uid, requests }: { uid: string; requests: DesignRequest[] }) {
  const [today] = useState(() => new Date());
  const [month, setMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(today);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState("");

  useEffect(() => onSnapshot(
    query(collection(db, "todos"), where("userId", "==", uid)),
    snapshot => {
      setTodos(snapshot.docs.map(d => ({ ...(d.data() as Todo), id: d.id })).sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
      setFailed(false);
    },
    error => {
      console.error("Error fetching tasks:", error);
      setFailed(true);
    },
  ), [uid]);

  const attempt = async (action: () => Promise<unknown>, failure: string) => {
    try {
      await action();
      return true;
    } catch (error) {
      console.error(failure, error);
      toast.error(failure);
      return false;
    }
  };

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const saved = await attempt(
      () => addDoc(collection(db, "todos"), { userId: uid, date: dateKey(selected), text: text.trim(), completed: false, createdAt: new Date().toISOString() }),
      "The task wasn't added. Please try again.",
    );
    if (saved) setText("");
  };

  const due = (day: string) => requests.filter(request => deadline(request) === day);
  const dueNow = due(dateKey(selected));
  const tasks = todos.filter(todo => todo.date === dateKey(selected));
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const changeMonth = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg" aria-live="polite">{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h3>
          <div className="flex">
            <Button variant="ghost" size="icon" className="size-11" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft /></Button>
            <Button variant="ghost" size="icon" className="size-11" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight /></Button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map(day => <abbr key={day} title={day} className="pb-1 text-sm text-white/75 no-underline">{day.slice(0, 2)}</abbr>)}
          {Array.from({ length: month.getDay() }, (_, i) => <span key={`blank-${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const date = new Date(month.getFullYear(), month.getMonth(), i + 1);
            const key = dateKey(date);
            const count = todos.filter(todo => todo.date === key && !todo.completed).length;
            const dueCount = due(key).length;
            const chosen = key === dateKey(selected);
            return (
              <button
                key={key}
                type="button"
                aria-pressed={chosen}
                aria-current={key === dateKey(today) ? "date" : undefined}
                aria-label={`${date.toLocaleDateString(undefined, { dateStyle: "long" })}${count ? `, ${count} open ${count === 1 ? "task" : "tasks"}` : ""}${dueCount ? `, ${dueCount} ${dueCount === 1 ? "design" : "designs"} due` : ""}`}
                onClick={() => setSelected(date)}
                className={`relative grid aspect-square place-items-center rounded-lg text-sm ${chosen ? "bg-sage font-medium text-night" : key === dateKey(today) ? "border border-white/50" : "hover:bg-white/10"}`}
              >
                {i + 1}
                {(count > 0 || dueCount > 0) && <span aria-hidden className="absolute bottom-1 flex gap-1">{count > 0 && <span className={`size-1.5 rounded-full ${chosen ? "bg-pine" : "bg-peach"}`} />}{dueCount > 0 && <span className={`size-1.5 rotate-45 ${chosen ? "bg-pine" : "bg-sky-200"}`} />}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex min-h-80 flex-col rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-6 lg:col-span-2">
        <h3 className="mb-3 text-lg">{selected.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</h3>
        <ul className="max-h-72 flex-1 overflow-y-auto">
          {failed && <li role="alert" className="py-6 text-white/80">Your tasks couldn&apos;t be loaded. Refresh the page to try again.</li>}
          {!failed && tasks.length === 0 && dueNow.length === 0 && <li className="py-6 text-white/75">No tasks for this day.</li>}
          {dueNow.map(request => <li key={request.id} className="flex min-h-12 items-center gap-3 border-b border-white/10 last:border-0"><span aria-hidden className="mx-1.5 size-2 rotate-45 bg-sky-200" /><span className="min-w-0 break-words">Design for {request.customerName || "a customer"} is due</span></li>)}
          {tasks.map(todo => (
            <li key={todo.id} className="flex items-center gap-2 border-b border-white/10 last:border-0">
              <label className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3">
                <input
                  type="checkbox" checked={todo.completed} className="size-5 shrink-0 accent-peach"
                  onChange={() => attempt(() => updateDoc(doc(db, "todos", todo.id), { completed: !todo.completed }), "The task wasn't updated. Please try again.")}
                />
                <span className={`min-w-0 break-words ${todo.completed ? "text-white/70 line-through" : ""}`}>{todo.text}</span>
              </label>
              <Button variant="ghost" size="icon" className="size-11 text-red-300 hover:bg-red-500/10 hover:text-red-200" aria-label={`Delete task: ${todo.text}`}
                onClick={() => attempt(() => deleteDoc(doc(db, "todos", todo.id)), "The task wasn't deleted. Please try again.")}><Trash2 /></Button>
            </li>
          ))}
        </ul>
        <form onSubmit={add} className="mt-4 flex gap-2">
          <input aria-label="New task" placeholder="Add a task" maxLength={200} value={text} onChange={e => setText(e.target.value)} className={fieldClass} />
          <Button type="submit" aria-label="Add task" disabled={!text.trim()} className="h-auto w-14 rounded-xl"><Plus /></Button>
        </form>
      </div>
    </div>
  );
}
