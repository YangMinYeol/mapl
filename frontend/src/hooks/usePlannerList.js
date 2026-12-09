import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { LoginExpiredError } from "../util/error";

// 화면을 바꾼 뒤 도착한 응답은 현재 목록에 반영하지 않는다.
export function usePlannerList(query) {
  const current = useRef(null);
  const sequence = useRef(0);
  const [result, setResult] = useState(null);

  useLayoutEffect(() => {
    current.current = query;
    return () => {
      current.current = null;
    };
  }, [query]);

  const reload = useCallback(async () => {
    const request = current.current;
    if (!request) return;
    const id = ++sequence.current;
    setResult((previous) => ({
      query: request,
      items: previous?.query === request ? previous.items : [],
      pending: true,
      error: false,
      ready: previous?.query === request && previous.ready,
    }));
    const stillCurrent = () =>
      current.current === request && sequence.current === id;
    try {
      const items = await request();
      if (stillCurrent())
        setResult({ query: request, items, pending: false, ready: true });
    } catch (error) {
      if (stillCurrent()) {
        const cancelled =
          error instanceof LoginExpiredError || error?.name === "AbortError";
        setResult((previous) => ({
          ...previous,
          pending: false,
          error: !cancelled,
        }));
        if (!cancelled) throw error;
      }
    }
  }, []);

  useEffect(() => {
    void reload().catch(() => {});
    return function invalidateRequests() {
      // 진행 중인 모든 요청을 무효화하려면 정리 시점의 번호를 올려야 한다.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      sequence.current++;
    };
  }, [query, reload]);

  const matchesQuery = Boolean(result && result.query === query);
  const updateItems = useCallback((update) => {
    const request = current.current;
    setResult((previous) =>
      previous && previous.query === request
        ? { ...previous, items: update(previous.items) }
        : previous,
    );
  }, []);
  return [
    matchesQuery ? result.items : [],
    reload,
    {
      pending: Boolean(query && (!matchesQuery || result.pending)),
      error: Boolean(matchesQuery && result?.error),
      ready: Boolean(matchesQuery && result?.ready),
    },
    updateItems,
  ];
}
