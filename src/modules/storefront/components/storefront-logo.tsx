import Link from "next/link";

export function StorefrontLogo({ brandName = "Crafty" }: Readonly<{ brandName?: string }>) {
  return (
    <Link
      href="/"
      aria-label={`${brandName} home`}
      className="max-w-[15rem] truncate text-xl font-semibold uppercase tracking-[0.34em] text-black sm:text-2xl"
    >
      {brandName}
    </Link>
  );
}
