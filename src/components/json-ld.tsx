import { headers } from "next/headers";
import Script from "next/script";

import { serializeJsonLd } from "@/modules/seo/structured-data";

type JsonLdProps = Readonly<{
  id: string;
  data: unknown;
}>;

export async function JsonLd({ id, data }: JsonLdProps) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <Script
      id={id}
      {...(nonce ? { nonce } : {})}
      type="application/ld+json"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
