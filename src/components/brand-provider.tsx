"use client";

import { createContext, useContext, type ReactNode } from "react";

export type BrandIdentity = Readonly<{
  brandName: string;
  logoUrl: string | null;
}>;

const BrandContext = createContext<BrandIdentity>({ brandName: "Crafty", logoUrl: null });

export function BrandProvider({
  value,
  children,
}: Readonly<{ value: BrandIdentity; children: ReactNode }>) {
  return <BrandContext.Provider value={value}>{children}</BrandContext.Provider>;
}

export function useBrand() {
  return useContext(BrandContext);
}
