"use client";

import Link from "next/link";

import { useBrand } from "@/components/brand-provider";
import { cn } from "@/lib/cn";

export function Logo({ compact = false }: Readonly<{ compact?: boolean }>) {
  const { brandName, logoUrl } = useBrand();
  const initial = brandName.trim().charAt(0).toUpperCase() || "C";

  return (
    <Link href="/" className="inline-flex items-center gap-3" aria-label={`${brandName} home`}>
      <span
        className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-2xl bg-primary font-display text-xl font-bold text-primary-foreground shadow-sm"
        aria-hidden="true"
      >
        {logoUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- logoUrl is administrator-configured and may use arbitrary remote origins. */}
            <img src={logoUrl} alt="" className="size-full object-cover" />
          </>
        ) : (
          initial
        )}
      </span>
      <span className={cn("min-w-0", compact && "lg:hidden")}>
        <span className="block truncate font-display text-xl font-semibold leading-none">
          {brandName}
        </span>
        <span className="mt-1 block whitespace-nowrap text-[0.65rem] font-bold uppercase tracking-[0.2em] text-muted-foreground">
          Jewellery catalog
        </span>
      </span>
    </Link>
  );
}
