import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin-auth";
import { saveSettings, settingsInput } from "@/lib/settings";

/** Test mode on/off, and where test texts and emails go. */
export async function POST(req: Request) {
  if (!(await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = settingsInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "Check the form." }, { status: 400 });
  if (parsed.data.test_mode && !parsed.data.test_email && !parsed.data.test_phone) {
    return Response.json({ error: "Add your phone or email so test messages have somewhere to go." }, { status: 400 });
  }
  return Response.json({ settings: await saveSettings(parsed.data) });
}
