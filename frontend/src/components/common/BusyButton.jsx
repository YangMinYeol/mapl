import { ACTION_DELAY, useDelayedBusy } from "../../hooks/useDelayedBusy";

export default function BusyButton({
  busy,
  disabled,
  children,
  className = "",
  type = "button",
  ...props
}) {
  const visible = useDelayedBusy(busy, ACTION_DELAY);
  const label =
    props["aria-label"] ??
    (typeof children === "string" ? children : undefined);
  return (
    <button
      {...props}
      type={type}
      className={`mapl-busy-button ${className}`}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      aria-label={busy && label ? `${label} 진행 중` : props["aria-label"]}
    >
      <span className={visible ? "mapl-busy-label" : undefined}>
        {children}
      </span>
      {visible && (
        <span
          className="mapl-loading-spinner mapl-button-spinner"
          aria-hidden="true"
        />
      )}
    </button>
  );
}
