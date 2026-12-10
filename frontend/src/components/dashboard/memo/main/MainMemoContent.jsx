import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { memoEmptyMessages } from "../memoEmptyMessages";
import {
  usePlannerData,
  usePlannerUser,
} from "../../../../context/PlannerDataContext";
import { LINKED_MEMO } from "../../../../constants/messages";
import { useModal } from "../../../../context/ModalContext";
import BusyButton from "../../../common/BusyButton";
import { useRefreshAfterChange } from "../../../../hooks/useRefreshAfterChange";
import { getActionError } from "../../../../util/error";
import {
  formatDateYYYYMMDD,
  postponeDates,
  setDateByPeriod,
} from "../../../../util/dateUtil";
import {
  MEMO_MODAL_MODE,
  canPostponeMemo,
  dailyMemoObjectToArray,
  separateDailyAndRangeMemos,
  sortMemos,
} from "../../../../util/memoUtil";
import RecordSkeleton from "../../RecordSkeleton";
import MemoModal from "../../../memo/MemoModal";
import MainMemoItem from "./MainMemoItem";

export default function MainMemoContent({
  dashboardDatas,
  selectedPeriod,
  selectedDate,
  loadDashboardDatas,
  loadCalendarDatas,
  openLinkModal,
  onEdit,
  feedback,
  previewChange,
}) {
  const navigate = useNavigate();
  const [memoText, setMemoText] = useState("");
  const [isQuickSaving, setIsQuickSaving] = useState(false);
  const quickSavePending = useRef(false);
  const { openConfirm, notify } = useModal();
  const user = usePlannerUser();
  const { memoApi } = usePlannerData();
  const {
    addMemo,
    deleteLinkedMemos,
    deleteMemo,
    postponeMemo,
    setLinkedMemosCompletion,
    setMemoCompletion,
  } = memoApi;
  const [isMemoModalOpen, setIsMemoModalOpen] = useState(false);
  const refresh = useRefreshAfterChange();
  const rowJobs = useRef(new Map());
  const [pendingRows, setPendingRows] = useState(new Map());
  const rowKey = (memo) =>
    memo.isLinked || memo.link === memo.id
      ? `link:${memo.link}`
      : `memo:${memo.id}`;

  async function changeRow(memo, action, request, ...refreshers) {
    const key = rowKey(memo);
    if (rowJobs.current.has(key)) return;
    rowJobs.current.set(key, action);
    setPendingRows(new Map(rowJobs.current));
    let preview;
    try {
      preview = previewChange(memo, action);
      await request();
      preview.confirm();
      await refresh(
        "메모를 변경했어요. 목록을 갱신하지 못했어요.",
        ...refreshers,
      );
    } catch (error) {
      preview?.rollback();
      throw error;
    } finally {
      rowJobs.current.delete(key);
      setPendingRows(new Map(rowJobs.current));
    }
  }

  // 메모 정렬
  function sortDashboardMemos(memos) {
    const { dailyMemos, rangeMemos } = separateDailyAndRangeMemos(memos);
    const sortedDaily = sortMemos(dailyMemoObjectToArray(dailyMemos), true);
    const sortedRange = sortMemos(rangeMemos, false);

    return [...sortedRange, ...sortedDaily];
  }

  // 메모 추가
  function handleAddMemo() {
    if (quickSavePending.current) return;
    if (!user) {
      navigate("/login");
      return;
    }
    if (memoText.trim()) {
      addNewMemo();
    } else {
      setIsMemoModalOpen(true);
    }
  }

  // 빠른 메모 추가
  async function addNewMemo() {
    quickSavePending.current = true;
    setIsQuickSaving(true);
    try {
      const { startDate, endDate } = setDateByPeriod(
        selectedPeriod,
        selectedDate,
      );
      await addMemo([
        {
          userId: user.id,
          content: memoText,
          startDate,
          endDate,
          periodId: selectedPeriod.id,
          isLinked: false,
        },
      ]);
      setMemoText("");
      void refresh(
        "메모를 추가했어요. 목록을 갱신하지 못했어요.",
        loadDashboardDatas,
        loadCalendarDatas,
      );
    } catch (error) {
      const message = getActionError(
        error,
        "메모를 저장하지 못했어요. 다시 시도해 주세요.",
      );
      if (message) notify(message, "error");
    } finally {
      quickSavePending.current = false;
      setIsQuickSaving(false);
    }
  }

  // 메모 삭제
  function handleDeleteMemo(memo) {
    openConfirm(
      memo.isLinked ? "연결된 메모를 모두 삭제할까요?" : "메모를 삭제할까요?",
      "삭제한 메모는 되돌릴 수 없어요.",
      async () => {
        if (memo.isLinked) await deleteLinkedMemos(memo.link, memo.id);
        else await deleteMemo(memo.id);
        void refresh(
          "메모를 삭제했어요. 목록을 갱신하지 못했어요.",
          loadDashboardDatas,
          loadCalendarDatas,
        );
      },
      undefined,
      { yes: "삭제", pending: "삭제 중…" },
    );
  }

  // 메모 미루기,연장하기
  async function handlePostponeMemo(memo) {
    if (!canPostponeMemo(memo, selectedPeriod.name)) return;
    try {
      const { newStartDate, newEndDate } = postponeDates(
        selectedPeriod,
        memo.startDate,
      );

      const change = {
        memoId: memo.id,
        startDate: newStartDate,
        endDate: newEndDate,
        expectedStartDate: formatDateYYYYMMDD(memo.startDate),
        expectedEndDate: formatDateYYYYMMDD(memo.endDate),
      };
      await changeRow(
        memo,
        "postpone",
        () => postponeMemo(change),
        loadDashboardDatas,
        loadCalendarDatas,
      );
    } catch (error) {
      const message = getActionError(
        error,
        "메모를 미루지 못했어요. 다시 시도해 주세요.",
      );
      if (message) notify(message, "error");
      if (error.status === 409) {
        await refresh(
          "최신 메모 목록을 불러오지 못했어요.",
          loadDashboardDatas,
          loadCalendarDatas,
        );
      }
    }
  }

  // 메모 완료 상태 변경
  async function handleToggleMemoCompletion(memo) {
    function showFailure(error) {
      const message = getActionError(
        error,
        "메모 완료 상태를 바꾸지 못했어요. 다시 시도해 주세요.",
      );
      if (message) notify(message, "error");
    }

    const completed = !memo.completed;
    const saveCompletion = (request) =>
      changeRow(memo, "complete", request, loadDashboardDatas);

    try {
      if (memo.isLinked) {
        openConfirm(
          LINKED_MEMO.TITLE,
          memo.completed
            ? "연결된 메모의 완료를 취소할까요?"
            : "연결된 메모를 모두 완료할까요?",
          () =>
            saveCompletion(() =>
              setLinkedMemosCompletion(memo.link, memo.id, completed),
            ),
          undefined,
          { yes: "확인", pending: true, onError: showFailure },
        );
      } else {
        await saveCompletion(() => setMemoCompletion(memo.id, completed));
      }
    } catch (error) {
      showFailure(error);
    }
  }

  // Enter키 눌렀을때 메모 추가
  function handleKeyPress(e) {
    if (
      e.key === "Enter" &&
      !e.repeat &&
      !e.nativeEvent.isComposing &&
      e.keyCode !== 229
    ) {
      e.preventDefault();
      handleAddMemo();
    }
  }

  // 입력값 변경 시 상태 업데이트
  function handleMemoChange(e) {
    setMemoText(e.target.value);
  }

  const visibleMemos =
    selectedPeriod.name === "Day"
      ? sortDashboardMemos(dashboardDatas)
      : dashboardDatas;

  return (
    <div className="h-[480px] border-b border-mapl-slate">
      <div className="overflow-auto h-11/12 dashboard-main-content">
        <RecordSkeleton />
        {feedback}
        {visibleMemos.length === 0 && !feedback ? (
          <p className="memo-empty">{memoEmptyMessages[selectedPeriod.name]}</p>
        ) : (
          <ul>
            {visibleMemos.map((memo) => (
              <li key={memo.id}>
                <MainMemoItem
                  memo={memo}
                  onComplete={handleToggleMemoCompletion}
                  onDelete={handleDeleteMemo}
                  onEdit={onEdit}
                  onPostpone={handlePostponeMemo}
                  openLinkModal={openLinkModal}
                  selectedPeriod={selectedPeriod}
                  pending={pendingRows.get(rowKey(memo))}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex items-center p-2 h-1/12 dashboard-content-add">
        <input
          className="px-1 mapl-input w-15/16"
          aria-label="빠른 메모"
          placeholder="메모 입력"
          value={memoText}
          onChange={handleMemoChange}
          onKeyDown={handleKeyPress}
          readOnly={isQuickSaving}
          maxLength={100}
        />
        <BusyButton
          busy={isQuickSaving}
          className="planner-action"
          onClick={handleAddMemo}
        >
          {memoText.trim() ? "저장" : "추가"}
        </BusyButton>
      </div>
      <MemoModal
        isOpen={isMemoModalOpen}
        onClose={() => setIsMemoModalOpen(false)}
        selectedDate={selectedDate}
        mode={MEMO_MODAL_MODE.CREATE}
        loadDashboardDatas={loadDashboardDatas}
        loadCalendarDatas={loadCalendarDatas}
        selectedPeriod={selectedPeriod}
      />
    </div>
  );
}
