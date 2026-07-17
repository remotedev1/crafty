"use client";

import { useActionState, useMemo } from "react";

import { SubmitButton } from "@/modules/categories/components/form-controls";
import { cancelSaleAction, completeSaleAction, reserveSaleAction } from "@/modules/sales/actions";
import type { SaleActionState } from "@/modules/sales/types";

const initial: SaleActionState = { status: "idle" };

type ActionKind = "reserve" | "complete" | "cancel";

export function SaleActionPanel({
  saleId,
  version,
  status,
}: Readonly<{ saleId: string; version: number; status: string }>) {
  const actionKind: ActionKind =
    status === "DRAFT" ? "reserve" : status === "RESERVED" ? "complete" : "cancel";
  const action = useMemo(() => {
    if (actionKind === "reserve") return reserveSaleAction.bind(null, saleId);
    if (actionKind === "complete") return completeSaleAction.bind(null, saleId);
    return cancelSaleAction.bind(null, saleId);
  }, [actionKind, saleId]);
  const [state, formAction] = useActionState(action, initial);

  if (status !== "DRAFT" && status !== "RESERVED") return null;
  return (
    <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
      <h2 className="font-display text-2xl font-semibold">Sale workflow</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        {status === "DRAFT"
          ? "Reserve stock first, or complete directly if every item is available."
          : "Complete the reserved sale to consume stock, or cancel to release every reservation."}
      </p>
      {state.status === "error" ? (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-danger/25 bg-danger-soft p-4 text-sm text-danger"
        >
          {state.message}
        </div>
      ) : null}
      <div className="mt-5 flex flex-wrap gap-3">
        {status === "DRAFT" ? (
          <>
            <form action={formAction}>
              <input type="hidden" name="version" value={version} />
              <SubmitButton label="Reserve stock" />
            </form>
            <DirectAction saleId={saleId} version={version} kind="complete" />
            <DirectAction saleId={saleId} version={version} kind="cancel" />
          </>
        ) : (
          <>
            <form action={formAction}>
              <input type="hidden" name="version" value={version} />
              <SubmitButton label="Complete sale" />
            </form>
            <DirectAction saleId={saleId} version={version} kind="cancel" />
          </>
        )}
      </div>
    </section>
  );
}

function DirectAction({
  saleId,
  version,
  kind,
}: Readonly<{ saleId: string; version: number; kind: "complete" | "cancel" }>) {
  const action = useMemo(
    () => (kind === "complete" ? completeSaleAction : cancelSaleAction).bind(null, saleId),
    [kind, saleId],
  );
  const [state, formAction] = useActionState(action, initial);
  return (
    <form action={formAction}>
      <input type="hidden" name="version" value={version} />
      <button
        type="submit"
        className={
          kind === "cancel"
            ? "min-h-11 rounded-xl border px-5 text-sm font-bold text-danger hover:bg-danger-soft"
            : "min-h-11 rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
        }
      >
        {kind === "complete" ? "Complete directly" : "Cancel sale"}
      </button>
      {state.status === "error" ? (
        <p className="mt-2 max-w-sm text-xs font-semibold text-danger">{state.message}</p>
      ) : null}
    </form>
  );
}
