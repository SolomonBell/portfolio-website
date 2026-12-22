"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

/** The popup's width (w-72) and the space kept around it, in pixels. */
const POPUP_WIDTH = 288;
const EDGE_GAP = 8;
/** With less room than this under the label, the popup opens above it. */
const MIN_SPACE_BELOW = 140;

/** "+ N more" on a day card. Hovering, tapping or pressing Enter shows the
 * titles in a floating box like the Investing section's. The box is placed
 * against the window, not the card, so the scrolling strip can't cut it off;
 * it closes on any scroll rather than drift away from its label. */
export default function MoreSessions({ titles }: { titles: string[] }) {
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const hovering = useRef(false);
  const [position, setPosition] = useState<CSSProperties | null>(null);
  const open = position !== null;

  const hide = () => setPosition(null);
  const show = () => {
    const label = wrapperRef.current?.getBoundingClientRect();
    if (!label) return;
    const pageWidth = document.documentElement.clientWidth;
    const left = Math.max(EDGE_GAP, Math.min(label.left, pageWidth - POPUP_WIDTH - EDGE_GAP));
    setPosition(
      window.innerHeight - label.bottom < MIN_SPACE_BELOW
        ? { left, bottom: window.innerHeight - label.top }
        : { left, top: label.bottom }
    );
  };

  useEffect(() => {
    if (!open) return;
    const close = () => setPosition(null);
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    const closeOutside = (e: PointerEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) close();
    };
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeOutside);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeOutside);
    };
  }, [open]);

  return (
    <span
      ref={wrapperRef}
      className="mt-2 self-start text-xs text-neutral-400"
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        hovering.current = true;
        show();
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== "mouse") return;
        hovering.current = false;
        hide();
      }}
      onBlur={hide}
    >
      <button
        type="button"
        aria-expanded={open}
        // A mouse click shouldn't close what hovering just opened.
        onClick={() => (open && !hovering.current ? hide() : show())}
        className="cursor-pointer underline decoration-dotted underline-offset-2"
      >
        + {titles.length} more
      </button>
      {position && (
        <span style={position} className="fixed z-30 block w-72 py-1">
          <span className="block wrap-break-word rounded-lg border border-white/10 bg-neutral-900 p-3 leading-relaxed text-neutral-300 shadow-xl">
            {titles.join(", ")}
          </span>
        </span>
      )}
    </span>
  );
}
