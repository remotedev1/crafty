export default function StorefrontLoading() {
  return (
    <div className="store-container py-16" aria-busy="true" aria-label="Loading catalogue">
      <div className="h-4 w-28 animate-pulse bg-black/10" />
      <div className="mt-5 h-16 max-w-xl animate-pulse bg-black/10" />
      <div className="mt-14 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index}>
            <div className="aspect-[4/5] animate-pulse bg-black/10" />
            <div className="mt-3 h-4 animate-pulse bg-black/10" />
          </div>
        ))}
      </div>
    </div>
  );
}
