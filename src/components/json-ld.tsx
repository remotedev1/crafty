import Script from "next/script";

import { serializeJsonLd } from "@/modules/seo/structured-data";

type JsonLdProps = Readonly<{
  id: string;
  data: unknown;
}>;

export function JsonLd({ id, data }: JsonLdProps) {
  return (
    <Script
      id={id}
      type="application/ld+json"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
