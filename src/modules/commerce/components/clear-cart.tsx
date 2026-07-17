"use client";
import { useEffect } from "react";
import { useCart } from "@/modules/commerce/components/cart-provider";
export function ClearCartOnSuccess({ active }: Readonly<{ active: boolean }>) {
  const { clear } = useCart();
  useEffect(() => {
    if (active) clear();
  }, [active, clear]);
  return null;
}
