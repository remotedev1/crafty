export default function AdminLoading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading administration page">
      <div className="space-y-3 border-b pb-6">
        <div className="h-3 w-24 animate-pulse rounded-full bg-surface-muted" />
        <div className="h-10 max-w-xl animate-pulse rounded-2xl bg-surface-muted" />
        <div className="h-4 max-w-2xl animate-pulse rounded-full bg-surface-muted" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-40 animate-pulse rounded-3xl border bg-surface-muted" />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-3xl border bg-surface-muted" />
    </div>
  );
}
