import { useModal } from "../context/ModalContext";
import { LoginExpiredError } from "../util/error";

export function useRefreshAfterChange() {
  const { notify } = useModal();
  return async (message, ...refreshers) => {
    const results = await Promise.allSettled(
      refreshers.map(async (refresh) => refresh()),
    );
    const failed = results.some(
      ({ status, reason }) =>
        status === "rejected" &&
        !(reason instanceof LoginExpiredError) &&
        reason?.name !== "AbortError",
    );
    if (failed) notify(message, "warning");
  };
}
