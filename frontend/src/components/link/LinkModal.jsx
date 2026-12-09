import { useEffect, useRef, useState } from "react";
import ModalLayout from "../common/modal/ModalLayout";
import { fetchLinkedMemos, unlinkMemo } from "../../api/memo";
import { useModal } from "../../context/ModalContext";
import { useDelayedBusy } from "../../hooks/useDelayedBusy";
import { useRefreshAfterChange } from "../../hooks/useRefreshAfterChange";
import { getActionError } from "../../util/error";
import BusyButton from "../common/BusyButton";
import { sortMemos } from "../../util/memoUtil";
import LinkMemoItem from "./LinkMemoItem";

export default function LinkModal({
  isOpen,
  onClose,
  selectedLinkMemo,
  onDetached,
  loadDashboardDatas,
  loadCalendarDatas,
}) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [unlinking, setUnlinking] = useState(false);
  const running = useRef(false);
  const refresh = useRefreshAfterChange();
  const { notify } = useModal();

  const linkId = selectedLinkMemo?.link;
  const currentId = selectedLinkMemo?.id;
  const currentResult =
    result?.linkId === linkId && result?.attempt === attempt ? result : null;
  const waiting = isOpen && linkId != null && !currentResult;
  const showSkeleton = useDelayedBusy(waiting);
  const linkedMemos = currentResult?.items ?? [];
  const isOriginal = currentId != null && currentId === linkId;
  const canUnlink =
    !isOriginal &&
    linkedMemos.length >= 2 &&
    linkedMemos.some((memo) => memo.id === currentId) &&
    linkedMemos.some((memo) => memo.id === linkId);
  const displayedMemos = [
    ...linkedMemos.filter((memo) => memo.id === currentId),
    ...linkedMemos.filter((memo) => memo.id !== currentId),
  ];
  useEffect(() => {
    if (!isOpen || linkId == null) {
      setResult(null);
      return;
    }
    let current = true;
    fetchLinkedMemos(linkId)
      .then((items) => {
        if (current)
          setResult({ linkId, attempt, items: sortMemos(items, false) });
      })
      .catch((error) => {
        if (!current) return;
        const message = getActionError(
          error,
          "연결된 메모를 불러오지 못했어요.",
        );
        if (message) {
          setResult({ linkId, attempt, error: true });
          notify(message, "error");
        }
      });
    return () => {
      current = false;
    };
  }, [isOpen, linkId, attempt, notify]);

  // 링크 해제
  async function handleUnlinkMemo() {
    if (running.current || !canUnlink) return;
    running.current = true;
    setUnlinking(true);
    try {
      const { detachedIds } = await unlinkMemo(currentId, linkId);
      onDetached(detachedIds);
      onClose();
      void refresh(
        "연결을 해제했어요. 목록을 갱신하지 못했어요.",
        loadDashboardDatas,
        loadCalendarDatas,
      );
    } catch (error) {
      const message = getActionError(
        error,
        "연결을 해제하지 못했어요. 다시 시도해 주세요.",
      );
      if (message) notify(message, "error");
    } finally {
      running.current = false;
      setUnlinking(false);
    }
  }

  return (
    <ModalLayout
      title="연결된 메모 목록"
      className="planner-link-dialog"
      isOpen={isOpen}
      onClose={onClose}
      isLoading={unlinking}
      loadingInFooter
      content={
        <>
          <div className="planner-link-summary">
            <span>선택한 메모</span>
            <strong>{selectedLinkMemo?.content}</strong>
          </div>
          <div
            className="planner-link-list"
            tabIndex={0}
            role="region"
            aria-label="연결된 메모"
            aria-busy={waiting}
          >
            {showSkeleton &&
              [0, 1, 2].map((row) => (
                <span
                  className="mapl-placeholder m-3"
                  key={row}
                  aria-hidden="true"
                />
              ))}
            {currentResult?.items?.length === 0 && (
              <p className="planner-link-empty">연결된 메모가 없어요.</p>
            )}
            <ul>
              {displayedMemos.map((memo) => (
                <li
                  key={memo.id}
                  className={
                    memo.id === currentId ? "planner-link-current" : undefined
                  }
                >
                  <LinkMemoItem
                    memo={memo}
                    isCurrent={memo.id === currentId}
                    isOriginal={memo.id === linkId}
                  />
                </li>
              ))}
            </ul>
          </div>
        </>
      }
      footer={
        <div className="record-actions">
          {currentResult?.error ? (
            <button
              type="button"
              className="mapl-button mapl-button-outline"
              onClick={() => setAttempt((value) => value + 1)}
            >
              다시 시도
            </button>
          ) : (
            selectedLinkMemo &&
            !isOriginal && (
              <BusyButton
                className="record-delete mapl-button mapl-button-danger"
                busy={unlinking}
                disabled={!canUnlink}
                onClick={handleUnlinkMemo}
              >
                현재 메모 연결 해제
              </BusyButton>
            )
          )}
          <button
            type="button"
            className="record-cancel mapl-button mapl-button-outline"
            onClick={onClose}
            disabled={unlinking}
          >
            닫기
          </button>
        </div>
      }
    />
  );
}
