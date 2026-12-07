import { useEffect, useState } from "react";

export const ACTION_DELAY = 400;
export const VIEW_DELAY = 800;

export function useDelayedBusy(pending, delay = VIEW_DELAY) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!pending) {
      setVisible(false);
      return;
    }
    const timer = window.setTimeout(() => setVisible(true), delay);
    return () => window.clearTimeout(timer);
  }, [pending, delay]);

  return Boolean(pending && visible);
}
