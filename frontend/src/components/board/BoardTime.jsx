import { useEffect, useState } from "react";
import { formatBoardTime } from "../../util/boardTime.mjs";

export function useBoardClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const interval = window.setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return now;
}

export default function BoardTime({ value, now, exact = false }) {
  const time = formatBoardTime(value, now, exact);
  if (!time) return <span>—</span>;
  return (
    <time dateTime={time.iso} title={exact ? undefined : time.full}>
      {time.label}
    </time>
  );
}
