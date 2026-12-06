import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/** The E&R monogram, gold on midnight like the invitation, as a square PNG for favicons. */
export async function monogram(px: number) {
  const italic = await readFile(join(process.cwd(), "assets/PlayfairDisplay-Italic.woff"));
  const regular = await readFile(join(process.cwd(), "assets/PlayfairDisplay-Regular.woff"));
  const ring = Math.max(1, Math.round(px / 32));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0B1A33", borderRadius: "50%" }}>
        <div
          style={{
            width: px - ring * 2,
            height: px - ring * 2,
            borderRadius: "50%",
            border: `${ring}px solid #C9A54C`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "Playfair Italic",
            fontSize: px * 0.4,
            color: "#E3C77A",
            lineHeight: 1,
          }}
        >
          E<span style={{ fontFamily: "Playfair", color: "#FAF6EC", fontSize: px * 0.32, margin: `0 ${px * 0.01}px` }}>&amp;</span>R
        </div>
      </div>
    ),
    {
      width: px,
      height: px,
      fonts: [
        { name: "Playfair Italic", data: italic, style: "italic", weight: 400 },
        { name: "Playfair", data: regular, style: "normal", weight: 400 },
      ],
    },
  );
}
