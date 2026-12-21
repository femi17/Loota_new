"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * A side icon's panel (owner, 21 Dec 2026: "when an icon is clicked, it should open a left slide modal, and if it is
 * clicked back it closes, or if another icon is clicked, the first closes and the new opens"): slides in from the left,
 * over the map and its messages, leaving the icons on the right free to tap. One at a time (the map closes the others).
 * `title` gives it a header with ✕ (panels with their own header leave it out). `bare`: the panel fills it and scrolls
 * itself (a chat, a list with a fixed header).
 */
export function SideDrawer({ id, label, title, onClose, bare = false, children }: { id: string; label: string; title?: ReactNode; onClose: () => void; bare?: boolean; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      role="dialog"
      aria-label={label}
      data-drawer={id}
      className="loota-drawer pointer-events-auto fixed inset-y-0 left-0 z-[45] flex w-[min(26rem,calc(100vw-4.75rem))] flex-col bg-ink text-paper shadow-[12px_0_40px_rgba(0,0,0,0.55)] ring-1 ring-line [@media(max-height:500px)]:w-[min(26rem,calc(100vw-8.5rem))]"
      style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)", paddingLeft: "env(safe-area-inset-left)" }}
    >
      {title && (
        <div className="flex shrink-0 items-center justify-between gap-2 px-4 pb-1 pt-4">
          <p className="font-display text-lg font-extrabold">{title}</p>
          <button type="button" aria-label="Close" onClick={onClose} className="flex size-9 items-center justify-center rounded-lg bg-ink-2 text-paper">
            ✕
          </button>
        </div>
      )}
      <div className={`flex min-h-0 flex-1 flex-col ${bare ? "" : "overflow-y-auto overscroll-contain p-4"}`}>{children}</div>
    </div>,
    document.body,
  );
}
