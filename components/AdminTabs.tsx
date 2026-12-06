"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const onHashChange = (cb: () => void) => {
  addEventListener("hashchange", cb);
  return () => removeEventListener("hashchange", cb);
};

type Panel = { id: string; label: string; badge?: number | string; node: ReactNode };

/**
 * /admin in tabs: one section on screen at a time. The bar stays put with the test-mode status,
 * a link to the site and Log out. The open tab is kept in the URL (#guests) so a refresh stays put.
 */
export default function AdminTabs({ panels, testMode }: { panels: Panel[]; testMode: boolean }) {
  const router = useRouter();
  const hash = useSyncExternalStore(onHashChange, () => location.hash.slice(1), () => "");
  const open = panels.some((p) => p.id === hash) ? hash : panels[0].id;

  function show(id: string) {
    history.pushState(null, "", `#${id}`); // back/forward steps through tabs too
    dispatchEvent(new HashChangeEvent("hashchange"));
    scrollTo({ top: 0 });
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
  }

  return (
    <>
      <div className="admin-tabs">
        <div className="admin-tabs-row">
          <div role="tablist" aria-label="Admin">
            {panels.map((p) => (
              <button key={p.id} type="button" role="tab" aria-selected={open === p.id} onClick={() => show(p.id)}>
                {p.label}
                {p.badge != null && <span className="badge">{p.badge}</span>}
              </button>
            ))}
          </div>
          <div className="admin-tabs-end">
            <button type="button" className={"mode " + (testMode ? "test" : "live")} onClick={() => show("test")}>
              {testMode ? "Test mode on" : "Live"}
            </button>
            <Link href="/">View site</Link>
            <button type="button" className="linklike" onClick={logout}>Log out</button>
          </div>
        </div>
      </div>
      {panels.map((p) => (
        <section key={p.id} role="tabpanel" hidden={open !== p.id} className="admin-panel">
          {p.node}
        </section>
      ))}
    </>
  );
}
