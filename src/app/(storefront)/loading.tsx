export default function StorefrontLoading() {
  return (
    <div className="store-container py-10 sm:py-14" aria-busy="true" aria-live="polite">
      <div className="animate-pulse">
        <div className="h-4 w-28 rounded bg-black/10" />
        <div className="mt-5 h-12 w-2/3 max-w-xl rounded bg-black/10" />
        <div className="mt-4 h-4 w-full max-w-2xl rounded bg-black/10" />
        <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="space-y-3">
              <div className="aspect-[4/5] rounded bg-black/10" />
              <div className="h-4 w-3/4 rounded bg-black/10" />
              <div className="h-3 w-1/2 rounded bg-black/10" />
            </div>
          ))}
        </div>
      </div>
      <span className="sr-only">Loading storefront</span>
    </div>
  );
}
