"use client";
// Shared by every admin editor:
// - warns before leaving a page with unsaved changes (closing the tab, reloading, or clicking
//   any link inside the admin), so half-typed work is never thrown away silently;
// - lets only one save run at a time, so fast repeated clicks on Save/Publish can't create copies.
import { useCallback, useEffect, useRef, useState } from "react";

export const LEAVE_MESSAGE = "You have changes that aren't saved. Leave this page and lose them?";

/** `snapshot` is everything the form would save; the page counts as changed when it differs from the last save. */
export function useEditorGuard(snapshot: unknown) {
  const current = JSON.stringify(snapshot);
  const [saved, setSaved] = useState(current);
  const dirty = current !== saved;
  const latest = useRef(current);
  const dirtyRef = useRef(dirty);
  const lock = useRef(false);

  useEffect(() => {
    latest.current = current;
    dirtyRef.current = dirty;
  }, [current, dirty]);

  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (!dirtyRef.current) return;
      e.preventDefault();
      e.returnValue = ""; // Older browsers need this to show their "Leave site?" box.
    }
    // Capture phase on the document runs before Next's <Link> handler, so a "Stay" stops the navigation.
    function onClick(e: MouseEvent) {
      if (!dirtyRef.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin === location.origin && url.pathname === location.pathname && url.search === location.search) return;
      if (!window.confirm(LEAVE_MESSAGE)) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  /**
   * Call after a successful save: the form becomes the "saved" version. Pass the snapshot that
   * was saved when the save also changed fields (for example Publish switching the status).
   */
  const markSaved = useCallback((savedSnapshot?: unknown) => {
    dirtyRef.current = false;
    setSaved(savedSnapshot === undefined ? latest.current : JSON.stringify(savedSnapshot));
  }, []);

  /** Runs one save at a time; a click while a save is still running is ignored. */
  const once = useCallback(async (fn: () => Promise<unknown>) => {
    if (lock.current) return;
    lock.current = true;
    try {
      await fn();
    } finally {
      lock.current = false;
    }
  }, []);

  /** For buttons that leave the page in code (router.push), not through a link. */
  const confirmLeave = useCallback(() => !dirtyRef.current || window.confirm(LEAVE_MESSAGE), []);

  return { dirty, markSaved, once, confirmLeave };
}
