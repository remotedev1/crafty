export default function AdminLoading() {
  return (
    <div className="space-y-6 p-6" aria-busy="true" aria-live="polite">
      <div className="animate-pulse space-y-5">
        <div className="h-8 w-56 rounded bg-black/10" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-28 rounded-xl bg-black/10" />
          ))}
        </div>
        <div className="h-72 rounded-xl bg-black/10" />
      </div>
      <span className="sr-only">Loading dashboard</span>
    </div>
  );
}
