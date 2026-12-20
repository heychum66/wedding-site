import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin-auth";
import { replyQrPng, replyQrSvg } from "@/lib/reply-qr";

/** The shared invitation QR code as a file for the printer. ?format=svg (default) or png. */
export async function GET(req: Request) {
  if (!(await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value))) {
    return new Response("Unauthorized", { status: 401 });
  }
  const png = new URL(req.url).searchParams.get("format") === "png";
  const body = png ? new Uint8Array(await replyQrPng()) : await replyQrSvg("#FFFFFF");
  return new Response(body, {
    headers: {
      "Content-Type": png ? "image/png" : "image/svg+xml",
      "Content-Disposition": `attachment; filename="rsvp-qr.${png ? "png" : "svg"}"`,
      "Cache-Control": "no-store",
    },
  });
}
