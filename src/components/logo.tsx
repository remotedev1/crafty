import Link from "next/link";

import { cn } from "@/lib/cn";

export function Logo({ compact = false }: Readonly<{ compact?: boolean }>) {
  return (
    <Link href="/" className="inline-flex items-center gap-3" aria-label="Crafty home">
      <span
        className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary font-display text-xl font-bold text-primary-foreground shadow-sm"
        aria-hidden="true"
      >
        C
      </span>
      <span className={cn("min-w-0", compact && "lg:hidden")}>
        <span className="block font-display text-xl font-semibold leading-none">Crafty</span>
        <span className="mt-1 block whitespace-nowrap text-[0.65rem] font-bold uppercase tracking-[0.2em] text-muted-foreground">
          Jewellery catalog
        </span>
      </span>
    </Link>
  );
}
