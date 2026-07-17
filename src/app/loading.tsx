export default function Loading() {
  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="text-center" role="status" aria-live="polite">
        <div className="mx-auto size-10 animate-spin rounded-full border-4 border-border border-t-primary" />
        <p className="mt-4 text-sm font-medium text-muted-foreground">Loading Crafty…</p>
      </div>
    </main>
  );
}
