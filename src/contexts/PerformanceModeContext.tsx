"use client";

import { createContext, useContext, type ReactNode } from "react";
import { usePerformanceMode } from "@/lib/hooks/usePerformanceMode";

interface PerformanceModeContextValue {
  isLiteMode: boolean;
}

const PerformanceModeContext = createContext<PerformanceModeContextValue>({
  isLiteMode: false,
});

export function PerformanceModeProvider({
  children,
}: {
  children: ReactNode;
}) {
  const isLiteMode = usePerformanceMode();

  return (
    <PerformanceModeContext.Provider value={{ isLiteMode }}>
      {children}
    </PerformanceModeContext.Provider>
  );
}

export function usePerformanceModeContext(): PerformanceModeContextValue {
  return useContext(PerformanceModeContext);
}
