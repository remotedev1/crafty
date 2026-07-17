import { ImageResponse } from "next/og";

import { siteConfig } from "@/config/site";

export const alt = "Crafty handmade jewellery";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        height: "100%",
        width: "100%",
        background: "#eee9e2",
        color: "#171717",
        alignItems: "center",
        justifyContent: "center",
        padding: "72px",
      }}
    >
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          border: "2px solid #171717",
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "column",
        }}
      >
        <div style={{ fontSize: 24, letterSpacing: "0.35em", textTransform: "uppercase" }}>
          Handmade jewellery catalogue
        </div>
        <div style={{ fontSize: 112, marginTop: 28, letterSpacing: "-0.04em" }}>
          {siteConfig.name}
        </div>
        <div style={{ fontSize: 28, marginTop: 28, opacity: 0.65 }}>Made slowly. Worn often.</div>
      </div>
    </div>,
    size,
  );
}
