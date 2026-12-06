import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Evan & Remy · Saturday, September 18, 2027 · Pittsburgh, Pennsylvania";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The preview card a text or post shows for the link: the invitation card, in miniature. */
export default async function Image() {
  const [regular, italic, hanken] = await Promise.all([
    readFile(join(process.cwd(), "assets/PlayfairDisplay-Regular.woff")),
    readFile(join(process.cwd(), "assets/PlayfairDisplay-Italic.woff")),
    readFile(join(process.cwd(), "assets/HankenGrotesk-Medium.ttf")),
  ]);
  const gold = "#E3C77A", line = "#C9A54C";
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          background: "linear-gradient(180deg, #14274A, #0B1A33)",
        }}
      >
        <div style={{ position: "absolute", top: 28, left: 28, right: 28, bottom: 28, border: `2px solid ${line}`, display: "flex" }} />
        <div style={{ position: "absolute", top: 40, left: 40, right: 40, bottom: 40, border: "1px solid rgba(201,165,76,.45)", display: "flex" }} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 30, fontFamily: "Playfair", fontSize: 150, color: gold, lineHeight: 1 }}>
            <span>Evan</span>
            <span style={{ fontFamily: "Playfair Italic", fontSize: 96 }}>&amp;</span>
            <span>Remy</span>
          </div>
          <div style={{ width: 140, height: 2, background: line, margin: "40px 0 34px", display: "flex" }} />
          <div style={{ fontFamily: "Playfair", fontSize: 44, color: "#FAF6EC" }}>Saturday, September 18, 2027</div>
          <div style={{ fontFamily: "Hanken", fontSize: 22, letterSpacing: 8, color: gold, textTransform: "uppercase", marginTop: 22 }}>
            Pittsburgh, Pennsylvania
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Playfair", data: regular, style: "normal", weight: 400 },
        { name: "Playfair Italic", data: italic, style: "italic", weight: 400 },
        { name: "Hanken", data: hanken, style: "normal", weight: 500 },
      ],
    },
  );
}
