import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";

export type Settings = { test_mode: boolean; test_phone: string | null; test_email: string | null };

/** Site settings from /admin. If the row is somehow missing, stay in test mode: never send by default. */
export async function getSettings(): Promise<Settings> {
  const [row] = await db()<Settings[]>`select test_mode, test_phone, test_email from app_settings where id = 1`;
  return row ?? { test_mode: true, test_phone: null, test_email: null };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const settingsInput = z.object({
  test_mode: z.boolean(),
  test_phone: z.string().trim().max(40).default(""),
  test_email: z
    .string()
    .trim()
    .toLowerCase()
    .max(200)
    .default("")
    .refine((v) => !v || EMAIL.test(v), "That email doesn't look right."),
});

export async function saveSettings(s: z.infer<typeof settingsInput>) {
  const [row] = await db()<Settings[]>`
    insert into app_settings (id, test_mode, test_phone, test_email, updated_at)
    values (1, ${s.test_mode}, ${s.test_phone || null}, ${s.test_email || null}, now())
    on conflict (id) do update set
      test_mode = excluded.test_mode, test_phone = excluded.test_phone,
      test_email = excluded.test_email, updated_at = now()
    returning test_mode, test_phone, test_email`;
  return row;
}
