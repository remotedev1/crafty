export default function CategoryLoading() {
  return (
    <div className="space-y-6" aria-label="Loading categories">
      <div className="h-28 animate-pulse rounded-3xl bg-surface-muted" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-36 animate-pulse rounded-3xl bg-surface-muted" />
        ))}
      </div>
      <div className="h-20 animate-pulse rounded-2xl bg-surface-muted" />
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="h-24 animate-pulse rounded-2xl bg-surface-muted" />
      ))}
    </div>
  );
}
