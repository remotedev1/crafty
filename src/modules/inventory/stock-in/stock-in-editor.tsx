"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";

import {
  postStockReceiptAction,
  searchStockInVariants,
  type StockInSearchItem,
  type StockReceiptActionState,
} from "@/modules/inventory/stock-in/actions";
import { MAX_STOCK_RECEIPT_LINES } from "@/modules/inventory/stock-in/constants";

const field = "mt-1.5 min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15";
const button = "inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50";

type DraftLine = StockInSearchItem & { quantity: string; unitCost: string };

type Props = Readonly<{ initialQuery: string }>;

export function StockInEditor({ initialQuery }: Props) {
  const [sequence, setSequence] = useState(0);
  return (
    <StockInFlow
      key={sequence}
      initialQuery={sequence === 0 ? initialQuery : ""}
      newReceipt={() => setSequence((value) => value + 1)}
    />
  );
}

function StockInFlow({ initialQuery, newReceipt }: Props & { newReceipt: () => void }) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<StockInSearchItem[]>([]);
  const [searchState, setSearchState] = useState<"idle" | "searching" | "ready" | "error">(initialQuery.trim().length >= 2 ? "searching" : "idle");
  const searchNumber = useRef(0);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [reference, setReference] = useState("");
  const [supplier, setSupplier] = useState("");
  const [note, setNote] = useState("");
  const [review, setReview] = useState(false);
  const [receiptToken, setReceiptToken] = useState("");
  const [localError, setLocalError] = useState("");
  const initialState: StockReceiptActionState = { status: "idle" };
  const [state, formAction, pending] = useActionState(postStockReceiptAction, initialState);

  useEffect(() => {
    const startingQuery = initialQuery.trim();
    if (startingQuery.length < 2) return;
    const current = ++searchNumber.current;
    let active = true;
    void searchStockInVariants(startingQuery)
      .then((items) => {
        if (active && current === searchNumber.current) {
          setResults(items);
          setSearchState("ready");
        }
      })
      .catch(() => { if (active && current === searchNumber.current) setSearchState("error"); });
    return () => { active = false; };
  }, [initialQuery]);

  function handleSearch(value: string) {
    setQuery(value);
    setResults([]);
    const current = ++searchNumber.current;
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if (value.trim().length < 2) {
      setSearchState("idle");
      return;
    }
    setSearchState("searching");
    searchTimer.current = setTimeout(() => {
      void searchStockInVariants(value.trim())
        .then((items) => {
          if (current !== searchNumber.current) return;
          setResults(items);
          setSearchState("ready");
        })
        .catch(() => {
          if (current !== searchNumber.current) return;
          setSearchState("error");
        });
    }, 260);
  }

  function addLine(variant: StockInSearchItem) {
    if (lines.some((line) => line.variantId === variant.variantId)) {
      setLocalError(`${variant.sku} is already in this receipt.`);
      return;
    }
    if (lines.length >= MAX_STOCK_RECEIPT_LINES) {
      setLocalError(`A receipt can include at most ${MAX_STOCK_RECEIPT_LINES} variants.`);
      return;
    }
    setLines((current) => [...current, { ...variant, quantity: "1", unitCost: "" }]);
    setLocalError("");
    setQuery("");
    setResults([]);
    setSearchState("idle");
    ++searchNumber.current;
    if (searchTimer.current) clearTimeout(searchTimer.current);
  }

  function updateLine(variantId: string, key: "quantity" | "unitCost", value: string) {
    setLines((current) => current.map((line) => line.variantId === variantId ? { ...line, [key]: value } : line));
    setLocalError("");
  }

  const totalUnits = lines.reduce((sum, line) => sum + (Number.isSafeInteger(Number(line.quantity)) && Number(line.quantity) > 0 ? Number(line.quantity) : 0), 0);
  const estimatedTotalPaise = lines.reduce((sum, line) => {
    if (!/^\d+(?:\.\d{1,2})?$/.test(line.unitCost.trim()) || !Number.isSafeInteger(Number(line.quantity))) return sum;
    return sum + Math.round(Number(line.unitCost) * 100) * Number(line.quantity);
  }, 0);
  const price = (paise: number) => (paise / 100).toLocaleString("en-IN", { style: "currency", currency: "INR" });

  function openReview() {
    if (!lines.length) { setLocalError("Add at least one jewellery variant to receive."); return; }
    if (lines.some((line) => !/^\d+$/.test(line.quantity) || Number(line.quantity) < 1 || Number(line.quantity) > 2_147_483_647)) {
      setLocalError("Each variant needs a positive, whole-number quantity.");
      return;
    }
    if (lines.some((line) => line.unitCost.trim() && (!/^\d+(?:\.\d{1,2})?$/.test(line.unitCost.trim()) || Number(line.unitCost) * 100 > 2_147_483_647))) {
      setLocalError("Enter valid unit costs with no more than two decimal places.");
      return;
    }
    if (reference.trim().length > 160 || supplier.trim().length > 120 || note.trim().length > 500) {
      setLocalError("Check the reference, supplier, and notes length.");
      return;
    }
    if (!receiptToken) setReceiptToken(crypto.randomUUID());
    setLocalError("");
    setReview(true);
  }

  if (state.status === "success") {
    return (
      <section role="status" className="mx-auto max-w-3xl space-y-6 rounded-3xl border bg-surface p-6 shadow-card sm:p-10">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-success-soft text-2xl text-success" aria-hidden="true">✓</div>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-success">Receipt posted</p>
          <h2 className="mt-2 font-display text-3xl font-semibold">Stock received successfully</h2>
          <p className="mt-2 text-sm text-muted-foreground">{state.message}</p>
        </div>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-surface-muted p-4"><dt className="text-xs text-muted-foreground">Reference</dt><dd className="mt-1 break-all font-semibold">{state.reference}</dd></div>
          <div className="rounded-2xl bg-surface-muted p-4"><dt className="text-xs text-muted-foreground">Variants</dt><dd className="mt-1 text-xl font-bold">{state.itemCount}</dd></div>
          <div className="rounded-2xl bg-surface-muted p-4"><dt className="text-xs text-muted-foreground">Units received</dt><dd className="mt-1 text-xl font-bold">{state.totalUnits}</dd></div>
        </dl>
        <p className="text-sm text-muted-foreground">Every line was posted to the inventory movement ledger with an audit record. Corrections require a separate adjustment.</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={newReceipt} className={`${button} bg-primary text-primary-foreground hover:opacity-90`}>Receive more stock</button>
          <Link href="/admin/inventory/movements" className={`${button} border hover:bg-surface-muted`}>View movement history</Link>
          <Link href="/admin/inventory" className={`${button} border hover:bg-surface-muted`}>Inventory</Link>
        </div>
      </section>
    );
  }

  const receiptPayload = JSON.stringify({
    receiptToken,
    reference,
    supplier,
    note,
    lines: lines.map((line) => ({ variantId: line.variantId, quantity: line.quantity, unitCost: line.unitCost })),
  });

  return (
    <div className="space-y-5">
      <div aria-label="Receipt progress" className="flex flex-wrap gap-2 text-xs font-bold">
        <span className={`rounded-full px-4 py-2 ${!review ? "bg-primary text-primary-foreground" : "bg-surface-muted text-muted-foreground"}`}>1 · Enter stock</span>
        <span className={`rounded-full px-4 py-2 ${review ? "bg-primary text-primary-foreground" : "bg-surface-muted text-muted-foreground"}`}>2 · Review & post</span>
      </div>
      {state.status === "error" ? (
        <div role="alert" className="rounded-2xl border border-danger/25 bg-danger-soft p-4 text-sm text-danger">
          <p className="font-bold">Receipt not posted</p>
          <p className="mt-1">{state.message}</p>
          {state.fieldErrors && Object.entries(state.fieldErrors).length ? <ul className="mt-2 list-inside list-disc space-y-1">{Object.entries(state.fieldErrors).slice(0, 8).map(([name, error]) => <li key={name}>{error}</li>)}</ul> : null}
        </div>
      ) : null}
      {localError ? <p role="alert" className="rounded-2xl border border-danger/25 bg-danger-soft p-4 text-sm text-danger">{localError}</p> : null}

      {!review ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(18rem,0.8fr)] xl:items-start">
          <section className="min-w-0 space-y-5 rounded-3xl border bg-surface p-5 shadow-card sm:p-7" aria-label="Receipt items">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Products</p>
              <h2 className="mt-2 font-display text-2xl font-semibold">Add variants</h2>
              <p className="mt-1 text-sm text-muted-foreground">Search by product name, SKU, or barcode. Add each variant once, then enter its received quantity.</p>
            </div>
            <label className="block text-sm font-semibold" htmlFor="stock-receipt-search">Find product or SKU
              <input
                id="stock-receipt-search" autoComplete="off" value={query}
                onChange={(event) => handleSearch(event.target.value)}
                placeholder="Search e.g. ring, bracelet or SKU..."
                className={field}
              />
            </label>
            <div className="-mt-2 text-xs text-muted-foreground" aria-live="polite">
              {searchState === "searching" ? "Searching inventory..." : searchState === "error" ? "Search failed. Edit the query to retry." : query.trim().length < 2 ? "Type at least 2 characters to search." : searchState === "ready" ? `${results.length} matching variants shown` : ""}
            </div>
            {results.length > 0 ? (
              <ul className="max-h-72 space-y-1 overflow-y-auto rounded-2xl border p-2" aria-label="Matching variants">
                {results.map((item) => {
                  const alreadyAdded = lines.some((line) => line.variantId === item.variantId);
                  return <li key={item.variantId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 hover:bg-surface-muted">
                    <div className="min-w-0"><p className="truncate text-sm font-semibold">{item.productName} · {item.variantName}</p><p className="text-xs text-muted-foreground">{item.sku} · {item.onHand} on hand</p></div>
                    <button type="button" disabled={alreadyAdded} onClick={() => addLine(item)} className={`${button} min-h-9 border px-3 hover:bg-surface-muted`}>{alreadyAdded ? "Added" : "+ Add"}</button>
                  </li>;
                })}
              </ul>
            ) : searchState === "ready" ? <p className="rounded-2xl bg-surface-muted p-4 text-sm text-muted-foreground">No variants found. Try another name or SKU.</p> : null}

            <div className="flex items-end justify-between gap-3 border-t pt-4">
              <div><h3 className="font-display text-xl font-semibold">Items to receive</h3><p className="text-xs text-muted-foreground">{lines.length} of {MAX_STOCK_RECEIPT_LINES} variants</p></div>
              {lines.length > 0 ? <button type="button" onClick={() => { setLines([]); setLocalError(""); }} className="text-sm font-semibold text-muted-foreground hover:text-foreground">Clear all</button> : null}
            </div>
            {lines.length ? <div className="space-y-3">
              {lines.map((line, index) => (
                <div key={line.variantId} className="rounded-2xl border bg-background/40 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><p className="font-semibold">{index + 1}. {line.productName}</p><p className="text-sm text-muted-foreground">{line.variantName} · {line.sku}</p><p className="mt-1 text-xs text-muted-foreground">Current on hand: {line.onHand}</p></div>
                    <button type="button" aria-label={`Remove ${line.sku}`} onClick={() => setLines((current) => current.filter((item) => item.variantId !== line.variantId))} className="rounded-lg px-2 py-1 text-sm font-semibold text-danger hover:bg-danger-soft">Remove</button>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <label className="text-sm font-semibold">Received quantity
                      <input type="number" inputMode="numeric" min="1" max="2147483647" step="1" value={line.quantity} onChange={(event) => updateLine(line.variantId, "quantity", event.target.value)} className={field} required />
                    </label>
                    <label className="text-sm font-semibold">Unit cost (₹) <span className="font-normal text-muted-foreground">optional</span>
                      <input type="number" inputMode="decimal" min="0" max="21474836.47" step="0.01" placeholder="0.00" value={line.unitCost} onChange={(event) => updateLine(line.variantId, "unitCost", event.target.value)} className={field} />
                      <span className="mt-1 block text-xs font-normal text-muted-foreground">Recorded on this receipt; does not change the product selling price.</span>
                    </label>
                  </div>
                </div>
              ))}
            </div> : <div className="rounded-2xl border border-dashed p-8 text-center"><p className="font-semibold">No items added yet</p><p className="mt-1 text-sm text-muted-foreground">Search for a product above, then select its exact variant.</p></div>}
          </section>

          <section className="space-y-5 rounded-3xl border bg-surface p-5 shadow-card sm:p-7 xl:sticky xl:top-5" aria-label="Receipt details">
            <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Receipt details</p><h2 className="mt-2 font-display text-2xl font-semibold">Goods received</h2><p className="mt-1 text-sm text-muted-foreground">Optional supplier and invoice information will be saved alongside the stock movements.</p></div>
            <label className="block text-sm font-semibold">Supplier / source <span className="font-normal text-muted-foreground">optional</span>
              <input value={supplier} onChange={(event) => setSupplier(event.target.value)} maxLength={120} placeholder="e.g. Local artisan" className={field} />
            </label>
            <label className="block text-sm font-semibold">Invoice / reference <span className="font-normal text-muted-foreground">optional</span>
              <input value={reference} onChange={(event) => setReference(event.target.value)} maxLength={160} placeholder="e.g. INV-2026-024" className={field} />
              <span className="mt-1 block text-xs font-normal text-muted-foreground">A receipt reference is generated if left blank.</span>
            </label>
            <label className="block text-sm font-semibold">Internal note <span className="font-normal text-muted-foreground">optional</span>
              <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} maxLength={500} placeholder="Batch, quality check, delivery note..." className={`${field} resize-y py-3`} />
            </label>
            <div className="space-y-2 rounded-2xl bg-surface-muted p-4 text-sm">
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">Variants</span><strong>{lines.length}</strong></div>
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">Units</span><strong>{totalUnits}</strong></div>
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">Entered cost total</span><strong>{price(estimatedTotalPaise)}</strong></div>
              <p className="text-xs text-muted-foreground">Estimate only; rows without a cost are excluded.</p>
            </div>
            <button type="button" onClick={openReview} disabled={!lines.length} className={`${button} w-full bg-primary text-primary-foreground hover:opacity-90`}>Review receipt</button>
          </section>
        </div>
      ) : (
        <section className="mx-auto max-w-4xl space-y-6 rounded-3xl border bg-surface p-5 shadow-card sm:p-8" aria-label="Review receipt">
          <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Final review</p><h2 className="mt-2 font-display text-2xl font-semibold">Confirm stock receipt</h2><p className="mt-2 text-sm text-muted-foreground">Check the SKU and quantity for every variant. Posting updates inventory immediately; changes afterward require a separate adjustment.</p></div>
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-2xl bg-surface-muted p-4"><span className="text-muted-foreground">Supplier</span><p className="mt-1 font-semibold">{supplier || "Not provided"}</p></div>
            <div className="rounded-2xl bg-surface-muted p-4"><span className="text-muted-foreground">Reference</span><p className="mt-1 font-semibold">{reference || `RCV-${receiptToken.replaceAll("-", "").slice(0, 12).toUpperCase()}`}</p></div>
          </div>
          {note ? <p className="rounded-2xl border p-4 text-sm"><strong>Note:</strong> {note}</p> : null}
          <div className="overflow-x-auto rounded-2xl border">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead className="bg-surface-muted text-xs uppercase tracking-wider text-muted-foreground"><tr><th className="px-4 py-3">Variant</th><th className="px-4 py-3 text-right">Qty</th><th className="px-4 py-3 text-right">Unit cost</th><th className="px-4 py-3 text-right">Line cost</th></tr></thead>
              <tbody>{lines.map((line) => <tr key={line.variantId} className="border-t"><td className="px-4 py-3"><p className="font-semibold">{line.productName} · {line.variantName}</p><p className="text-xs text-muted-foreground">{line.sku}</p></td><td className="px-4 py-3 text-right font-semibold">{line.quantity}</td><td className="px-4 py-3 text-right">{line.unitCost ? price(Math.round(Number(line.unitCost) * 100)) : "—"}</td><td className="px-4 py-3 text-right">{line.unitCost ? price(Math.round(Number(line.unitCost) * 100) * Number(line.quantity)) : "—"}</td></tr>)}</tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"><p className="font-semibold">{lines.length} variants · {totalUnits} units</p><p className="font-semibold">Entered cost total: {price(estimatedTotalPaise)}</p></div>
          <form action={formAction} className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <input type="hidden" name="receipt" value={receiptPayload} readOnly />
            <button type="button" onClick={() => { setReview(false); setLocalError(""); }} disabled={pending} className={`${button} border hover:bg-surface-muted`}>Edit receipt</button>
            <button type="submit" disabled={pending || !receiptToken} className={`${button} bg-primary text-primary-foreground hover:opacity-90`}>
              {pending ? "Posting stock..." : "Confirm & post stock"}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
