"use client";

import { createContext, useContext } from "react";

// Whether the signed-in person is view only. The edit controls read this and
// hide themselves; the server refuses viewers' saves either way.

const ReadOnlyContext = createContext(false);

export function ReadOnly({ value, children }: { value: boolean; children: React.ReactNode }) {
  return <ReadOnlyContext.Provider value={value}>{children}</ReadOnlyContext.Provider>;
}

export const useReadOnly = () => useContext(ReadOnlyContext);
