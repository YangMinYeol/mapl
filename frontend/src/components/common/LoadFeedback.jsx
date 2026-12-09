import { useDelayedBusy } from "../../hooks/useDelayedBusy";

export function LoadError({ message, onRetry }) {
  return (
    <div className="mapl-load-error">
      <p role="status">{message}</p>
      <button
        type="button"
        className="mapl-button mapl-button-outline"
        onClick={onRetry}
      >
        다시 시도
      </button>
    </div>
  );
}

export function DelayedFallback({ children, className }) {
  const visible = useDelayedBusy(true);
  return (
    <div className={className} aria-busy="true">
      {visible && children}
    </div>
  );
}
