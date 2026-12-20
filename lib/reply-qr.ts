import "server-only";
import { headers } from "next/headers";
import QRCode from "qrcode";

/** The one address printed (as a QR code) on every invitation: the site's RSVP page. */
export async function replyUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "") + "/rsvp";
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}/rsvp`;
}

const DARK = "#0B1A33";

export async function replyQrSvg(light = "#0000") {
  return QRCode.toString(await replyUrl(), { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: DARK, light } });
}

export async function replyQrPng() {
  return QRCode.toBuffer(await replyUrl(), { type: "png", width: 2000, margin: 2, errorCorrectionLevel: "M", color: { dark: DARK, light: "#FFFFFF" } });
}
