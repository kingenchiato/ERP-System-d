"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { VERSION } from "@/lib/company";
import { reduce, type Action } from "@/lib/reducer";
import { buildSeed } from "@/lib/seed";
import type { Employee, LedgerState } from "@/lib/types";

const KEY = "seiwa-ledger-v1";
const USER_KEY = "seiwa-user";

type Toast = { text: string; tone: "ok" | "bad" };

type Store = {
  state: LedgerState;
  userId: string | null;
  user: Employee | null;
  toast: Toast | null;
  act: (action: Action) => { error?: string };
  choose: (id: string) => void;
  reset: () => void;
};

const Ctx = createContext<Store | null>(null);

export function useLedger(): Store {
  const value = useContext(Ctx);
  if (!value) throw new Error("台帳がまだ開いていません");
  return value;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LedgerState | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LedgerState;
        if (parsed?.version === VERSION && Array.isArray(parsed.employees) && parsed.employees.length > 0) {
          setState(parsed);
        } else {
          setState(buildSeed());
        }
      } else {
        setState(buildSeed());
      }
    } catch {
      setState(buildSeed());
    }
    setUserId(localStorage.getItem(USER_KEY));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready || !state) return;
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [ready, state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const value = useMemo<Store | null>(() => {
    if (!state) return null;
    const user = state.employees.find((e) => e.id === userId) ?? null;
    return {
      state,
      userId,
      user,
      toast,
      act(action) {
        const result = reduce(state, action);
        setState(result.state);
        if (result.error) setToast({ text: result.error, tone: "bad" });
        else if (result.toast) setToast({ text: result.toast, tone: "ok" });
        return result;
      },
      choose(id) {
        localStorage.setItem(USER_KEY, id);
        setUserId(id);
      },
      reset() {
        localStorage.removeItem(KEY);
        setState(buildSeed());
        setToast({ text: "台帳を初期状態に戻しました", tone: "ok" });
      },
    };
  }, [state, userId, toast]);

  if (!ready || !value) {
    return (
      <div className="boot">
        <p className="boot-mark">清和</p>
        <p>台帳を開いています</p>
      </div>
    );
  }

  return (
    <Ctx.Provider value={value}>
      {children}
      {toast ? <div className={toast.tone === "bad" ? "toast bad" : "toast"}>{toast.text}</div> : null}
    </Ctx.Provider>
  );
}
