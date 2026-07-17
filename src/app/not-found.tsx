import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-6">
      <section className="max-w-lg text-center">
        <p className="text-sm font-bold uppercase tracking-widest text-primary">404</p>
        <h1 className="mt-3 font-display text-4xl font-semibold">
          This page is not in the collection.
        </h1>
        <p className="mt-4 text-muted-foreground">
          The address may be incorrect, or the page may have moved.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground"
        >
          Return home
        </Link>
      </section>
    </main>
  );
}
