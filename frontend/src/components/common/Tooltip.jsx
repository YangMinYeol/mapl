import { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export default function Tooltip({
  children,
  content,
  className = "",
  focusable = false,
  triggerLabel,
}) {
  const id = useId();
  const anchor = useRef(null);
  const popup = useRef(null);
  const [visible, setVisible] = useState(false);
  useLayoutEffect(() => {
    if (!visible) return;
    function position() {
      const rect = anchor.current.getBoundingClientRect();
      const tip = popup.current;
      const margin = 8;
      const top =
        rect.bottom + margin + tip.offsetHeight <= window.innerHeight
          ? rect.bottom + margin
          : rect.top - margin - tip.offsetHeight;
      tip.style.top = Math.max(margin, top) + "px";
      tip.style.left =
        Math.max(
          margin,
          Math.min(
            rect.left,
            document.documentElement.clientWidth - tip.offsetWidth - margin,
          ),
        ) + "px";
    }
    position();
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [visible, content]);
  const describedBy = visible ? id : undefined;
  return (
    <div
      ref={anchor}
      className={`relative inline-block ${className}`}
      tabIndex={focusable ? 0 : undefined}
      aria-describedby={focusable ? describedBy : undefined}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
      onKeyDown={(event) => {
        if (event.key === "Escape") setVisible(false);
      }}
    >
      {triggerLabel ? (
        <button
          type="button"
          className="mapl-help-trigger"
          aria-label={triggerLabel}
          aria-describedby={describedBy}
          onClick={() => setVisible(true)}
        >
          ?
        </button>
      ) : (
        children
      )}
      {visible &&
        createPortal(
          <div
            ref={popup}
            id={id}
            className={`planner-tooltip planner-tag-tooltip${triggerLabel ? " mapl-help-tooltip" : ""}`}
            role="tooltip"
          >
            {content}
          </div>,
          document.body,
        )}
    </div>
  );
}
