import Link from "next/link";

export function StorefrontLogo({
  brandName,
  logoUrl,
}: Readonly<{
  brandName?: string | undefined;
  logoUrl?: string | null | undefined;
}>) {
  return (
    <Link
      href="/"
      aria-label={`${brandName} home`}
      className="flex max-w-[18rem] items-center gap-3 text-black"
    >
      {logoUrl ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- logoUrl is administrator-configured and may use arbitrary remote origins. */}
          <img src={logoUrl} alt="" className="size-10 shrink-0 rounded-full object-cover" />
        </>
      ) : null}
      <span className="truncate text-xl font-semibold uppercase tracking-[0.28em] sm:text-2xl">
        {brandName}
      </span>
    </Link>
  );
}
