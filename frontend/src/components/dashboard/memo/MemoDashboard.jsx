import { useState } from "react";
import LinkModal from "../../link/LinkModal";
import MemoModal from "../../memo/MemoModal";
import { bucketQuotes } from "../../../constants/bucketQuotes";
import { LINKED_MEMO } from "../../../constants/messages";
import { useModal } from "../../../context/ModalContext";
import { MEMO_MODAL_MODE } from "../../../util/memoUtil";
import PeriodSelector from "./../PeriodSelector";
import MainMemo from "./../memo/main/MainMemo";
import SubMemo from "./../memo/sub/SubMemo";

export default function MemoDashboard({
  dashboardDatas,
  loadDashboardDatas,
  loadCalendarDatas,
  selectedDate,
  periods,
  selectedPeriod,
  setSelectedPeriod,
  feedback,
  applyDetachedMemos,
}) {
  const [memoPreviews, setMemoPreviews] = useState(new Map());
  const displayedMemos = dashboardDatas.flatMap((memo) => {
    const preview = memoPreviews.get(memo.id);
    if (!preview || (preview.saved && preview.source !== dashboardDatas))
      return [memo];
    return preview.patch ? [{ ...memo, ...preview.patch }] : [];
  });
  const periodMemos = displayedMemos.filter(
    (memo) => memo.periodId === selectedPeriod.id,
  );
  const totalMemos = periodMemos.length;
  const completedMemos = periodMemos.filter((memo) => memo.completed).length;

  // 링크 메모
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [selectedLinkMemo, setSelectedLinkMemo] = useState(null);
  const [editingMemo, setEditingMemo] = useState(null);
  const [quoteIndex, setQuoteIndex] = useState(() =>
    Math.floor(Math.random() * bucketQuotes.length),
  );
  const { openConfirm } = useModal();

  // 완료·미루기를 먼저 화면에 반영하고, 저장에 성공하면 새 목록을 받을 때까지만 유지한다.
  function previewChange(memo, action) {
    const affected = displayedMemos.filter((item) =>
      action === "complete" && memo.isLinked
        ? item.link === memo.link
        : item.id === memo.id,
    );
    function apply(saved, rollback = false) {
      setMemoPreviews((current) => {
        const next = new Map(
          [...current].filter(
            ([, preview]) =>
              !preview.saved || preview.source === dashboardDatas,
          ),
        );
        for (const item of affected) {
          if (rollback) {
            // 다른 메모의 변경은 그대로 두고 이번 요청에 포함된 항목만 복원한다.
            const previous = memoPreviews.get(item.id);
            if (previous) next.set(item.id, previous);
            else next.delete(item.id);
          } else {
            const patch =
              action === "complete" ? { completed: !memo.completed } : null;
            next.set(item.id, { patch, saved, source: dashboardDatas });
          }
        }
        return next;
      });
    }
    apply(false);
    return { confirm: () => apply(true), rollback: () => apply(true, true) };
  }

  function selectPeriod(period) {
    if (period.name === "Other" && bucketQuotes.length > 1) {
      setQuoteIndex(
        (index) =>
          (index + 1 + Math.floor(Math.random() * (bucketQuotes.length - 1))) %
          bucketQuotes.length,
      );
    }
    setSelectedPeriod(period);
  }

  function openEditMemo(memo) {
    if (memo.isLinked) {
      openConfirm(LINKED_MEMO.TITLE, LINKED_MEMO.EDIT_CONFIRM, () =>
        setEditingMemo(memo),
      );
    } else {
      setEditingMemo(memo);
    }
  }

  function openLinkModal(memo) {
    setSelectedLinkMemo(memo);
    setIsLinkModalOpen(true);
  }

  function closeLinkModal() {
    setIsLinkModalOpen(false);
  }

  return (
    <>
      <PeriodSelector
        periods={periods}
        selectedPeriod={selectedPeriod}
        setSelectedPeriod={selectPeriod}
      />
      <MainMemo
        previewChange={previewChange}
        feedback={feedback}
        dashboardDatas={periodMemos}
        periods={periods}
        selectedPeriod={selectedPeriod}
        selectedDate={selectedDate}
        totalMemos={totalMemos}
        completedMemos={completedMemos}
        loadDashboardDatas={loadDashboardDatas}
        loadCalendarDatas={loadCalendarDatas}
        openLinkModal={openLinkModal}
        onEdit={openEditMemo}
      />
      <SubMemo
        quote={bucketQuotes[quoteIndex]}
        dashboardDatas={displayedMemos}
        periods={periods}
        selectedPeriod={selectedPeriod}
        selectedDate={selectedDate}
        loadDashboardDatas={loadDashboardDatas}
        loadCalendarDatas={loadCalendarDatas}
        openLinkModal={openLinkModal}
        onEdit={openEditMemo}
      />
      {editingMemo && (
        <MemoModal
          isOpen
          onClose={() => setEditingMemo(null)}
          selectedDate={selectedDate}
          mode={MEMO_MODAL_MODE.EDIT}
          memo={editingMemo}
          selectedPeriod={
            periods.find((period) => period.id === editingMemo.periodId) ??
            selectedPeriod
          }
          loadDashboardDatas={loadDashboardDatas}
          loadCalendarDatas={loadCalendarDatas}
        />
      )}
      <LinkModal
        isOpen={isLinkModalOpen}
        onClose={closeLinkModal}
        selectedLinkMemo={selectedLinkMemo}
        onDetached={applyDetachedMemos}
        loadDashboardDatas={loadDashboardDatas}
        loadCalendarDatas={loadCalendarDatas}
      />
    </>
  );
}
