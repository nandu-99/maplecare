"use client";

import { Button } from "@base-ui/react/button";
import { Dialog } from "@base-ui/react/dialog";
import { SignOutIcon } from "@phosphor-icons/react/dist/csr/SignOut";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { createAuthClient } from "better-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { outlineButton } from "./visit-presentation";

const authClient = createAuthClient();

export function SignOut({ inSidebar = false }: { inSidebar?: boolean }) {
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  const router = useRouter();

  async function logout() {
    setPending(true);
    setError(false);
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error("Sign out failed.");
      router.replace("/sign-in");
      router.refresh();
    } catch {
      setError(true);
      setPending(false);
    }
  }

  return <div className="flex flex-wrap items-center gap-2">
    {error && <span role="alert" className={`text-xs ${inSidebar ? "text-[#ffccad]" : "text-attention-foreground"}`}>Couldn’t sign out.</span>}
    <Button className={inSidebar
      ? "inline-flex min-h-10 w-full items-center gap-2 rounded-lg border border-[#51443a] bg-[#322923] px-3.5 py-2 text-sm font-semibold text-[#f1e2d8] transition-colors hover:bg-[#43362e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4ba91] disabled:opacity-50"
      : outlineButton} disabled={pending} onClick={() => void logout()}>
      <SignOutIcon size={17} aria-hidden /> <span>Sign out</span>
    </Button>
  </div>;
}

export function VisitDrawer({ children, title, closeHref, openerId, focusKey }: {
  children: ReactNode; title: string; closeHref: string; openerId: string; focusKey: string;
}) {
  const router = useRouter();

  return <Dialog.Root open onOpenChange={(open) => { if (!open) router.replace(closeHref, { scroll: false }); }}>
    <Dialog.Portal>
      <Dialog.Backdrop className="fixed inset-0 z-40 bg-charcoal/25 transition-opacity duration-200 data-starting-style:opacity-0 data-ending-style:opacity-0 motion-reduce:transition-none" />
      <Dialog.Popup finalFocus={() => document.getElementById(openerId)}
        className="fixed inset-y-0 right-0 z-50 flex w-full flex-col overflow-hidden border-l border-[#e9dcd2] bg-surface shadow-xl outline-none transition-[transform,opacity] duration-200 data-starting-style:translate-x-6 data-starting-style:opacity-0 data-ending-style:translate-x-6 data-ending-style:opacity-0 sm:max-w-[570px] motion-reduce:transition-none">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-4">
          <Dialog.Title className="font-display text-xl font-semibold tracking-tight">{title}</Dialog.Title>
          <Dialog.Close aria-label="Close visit details" className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-line text-muted hover:bg-canvas focus-visible:outline-2 focus-visible:outline-primary">
            <XIcon size={18} aria-hidden />
          </Dialog.Close>
        </div>
        <div key={focusKey} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </Dialog.Popup>
    </Dialog.Portal>
  </Dialog.Root>;
}

export function RefreshVisibleQueue() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible" && navigator.onLine) router.refresh(); };
    const interval = window.setInterval(refresh, 20_000);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
  return null;
}
