"use client";

import { createContext, useContext } from "react";

export type Ctl = {
  projectId: string;
  today: string;
  toggle: (id: string) => void;
  create: (input: {
    title: string;
    parentId?: string;
    phaseId?: string | null;
  }) => void;
  setPhaseDone: (id: string, done: boolean) => void;
};

export const CtlContext = createContext<Ctl | null>(null);

export function useCtl(): Ctl {
  const c = useContext(CtlContext);
  if (!c) throw new Error("CtlContext missing");
  return c;
}
