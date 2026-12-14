import { useRef, useState } from "react";
import { useModal } from "../../context/ModalContext";
import {
  usePlannerData,
  usePlannerUser,
} from "../../context/PlannerDataContext";
import { faLink } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { getActionError } from "../../util/error";
import { useRefreshAfterChange } from "../../hooks/useRefreshAfterChange";
import { useMemoModalForm } from "../../hooks/useMemoModalForm";
import ModalLayout from "../common/modal/ModalLayout";
import RecordActions from "../common/modal/RecordActions";
import { formatDateYYYYMMDD } from "../../util/dateUtil";
import { MEMO_MODAL_MODE } from "../../util/memoUtil";
import Palette from "../common/Palette";
import DateTimeInput from "./DateTimeInput";

export default function MemoModal({
  isOpen,
  onClose,
  selectedDate,
  mode,
  loadDashboardDatas,
  loadCalendarDatas,
  memo,
  selectedPeriod,
}) {
  const {
    allDay,
    setAllDay,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    showStartDateSelect,
    setShowStartDateSelect,
    showEndDateSelect,
    setShowEndDateSelect,
    startTime,
    setStartTime,
    endTime,
    setEndTime,
    content,
    setContent,
    contentError,
    setContentError,
    dateTimeError,
    setDateTimeError,
    selectedColorId,
    setSelectedColorId,
  } = useMemoModalForm({ mode, memo, selectedDate, isOpen, selectedPeriod });

  const { notify } = useModal();
  const refresh = useRefreshAfterChange();
  const user = usePlannerUser();
  const {
    memoApi: { addMemo, deleteMemo, deleteLinkedMemos, updateMemo },
  } = usePlannerData();
  const [pending, setPending] = useState(null);
  const mutationPending = useRef(false);

  async function mutate(action, request) {
    if (mutationPending.current) return;
    mutationPending.current = true;
    setPending(action);
    try {
      await request();
      await reloadAndClose();
    } catch (error) {
      if (action === "delete") throw error;
      const message = getActionError(
        error,
        "메모를 저장하지 못했어요. 다시 시도해 주세요.",
      );
      if (message) notify(message, "error");
    } finally {
      mutationPending.current = false;
      setPending(null);
    }
  }

  // 메모 추가
  async function addDetailMemo() {
    if (!validateAndCheckContent()) return;
    return mutate("save", async () => {
      await addMemo([
        {
          userId: user.id,
          content,
          startDate:
            selectedPeriod.name === "Other"
              ? null
              : formatDateYYYYMMDD(startDate),
          endDate:
            selectedPeriod.name === "Other"
              ? null
              : formatDateYYYYMMDD(endDate),
          startTime: allDay ? null : startTime,
          endTime: allDay ? null : endTime,
          allDay,
          periodId: selectedPeriod.id,
          isLinked: false,
          colorId: selectedColorId,
        },
      ]);
    });
  }

  // 메모 수정
  async function editMemo() {
    if (!validateAndCheckContent()) return;
    return mutate("save", async () => {
      await updateMemo({
        id: memo.id,
        content,
        startDate:
          selectedPeriod.name === "Other"
            ? null
            : formatDateYYYYMMDD(startDate),
        endDate:
          selectedPeriod.name === "Other" ? null : formatDateYYYYMMDD(endDate),
        startTime: allDay ? null : startTime,
        endTime: allDay ? null : endTime,
        allDay,
        expectedLinkId: memo.isLinked ? memo.link : null,
        colorId: selectedColorId,
      });
    });
  }

  // 메모 삭제
  async function removeMemo() {
    return mutate("delete", async () => {
      if (memo.isLinked) await deleteLinkedMemos(memo.link, memo.id);
      else await deleteMemo(memo.id);
    });
  }

  // 날짜,시간 과 내용 유효성 검사
  function validateAndCheckContent() {
    const isDateTimeError = validateDateTime();
    const isContentBlank = content.trim() === "";

    setDateTimeError(!isDateTimeError);
    setContentError(isContentBlank);

    return isDateTimeError && !isContentBlank;
  }

  // 메모 목록 최신화 및 모달 닫기
  async function reloadAndClose() {
    onClose();
    void refresh(
      "메모에 변경 사항을 반영했어요. 목록을 갱신하지 못했어요.",
      loadDashboardDatas,
      loadCalendarDatas,
    );
  }

  // 시작,끝 날짜 시간 유효성 검사
  function validateDateTime() {
    if (selectedPeriod.name === "Other") return true;
    const start = new Date(formatDateYYYYMMDD(startDate) + "T00:00");
    const end = new Date(formatDateYYYYMMDD(endDate) + "T00:00");

    if (!allDay) {
      if (!startTime || !endTime) return false;
      const [startHour, startMin] = startTime.split(":").map(Number);
      const [endHour, endMin] = endTime.split(":").map(Number);
      start.setHours(startHour, startMin, 0, 0);
      end.setHours(endHour, endMin, 0, 0);
    }

    return start <= end;
  }

  const isEdit = mode === MEMO_MODAL_MODE.EDIT;
  const isDay = selectedPeriod.name === "Day";

  return (
    <ModalLayout
      title={
        isEdit && memo?.isLinked ? (
          <>
            메모<span className="sr-only"> (연결된 메모)</span>
          </>
        ) : (
          "메모"
        )
      }
      headingIcon={
        isEdit && memo?.isLinked ? <FontAwesomeIcon icon={faLink} /> : undefined
      }
      isOpen={isOpen}
      onClose={onClose}
      isLoading={Boolean(pending)}
      loadingInFooter
      content={
        <div className="record-fields">
          {selectedPeriod.name !== "Other" && (
            <section className="record-schedule" aria-label="일정">
              <div className="record-field-heading">
                <h3>일정</h3>
                {isDay && (
                  <label className="record-switch">
                    하루 종일
                    <input
                      type="checkbox"
                      checked={allDay}
                      onChange={(event) => setAllDay(event.target.checked)}
                    />
                  </label>
                )}
              </div>
              <div className="record-date-pair">
                <DateTimeInput
                  label="시작일"
                  showDateSelect={showStartDateSelect}
                  setShowDateSelect={setShowStartDateSelect}
                  date={startDate}
                  setDate={setStartDate}
                  time={startTime}
                  setTime={setStartTime}
                  allDay={allDay}
                  selectedPeriod={selectedPeriod}
                />
                <DateTimeInput
                  label="종료일"
                  minDate={startDate}
                  minTime={
                    formatDateYYYYMMDD(startDate) ===
                    formatDateYYYYMMDD(endDate)
                      ? startTime
                      : undefined
                  }
                  showDateSelect={showEndDateSelect}
                  setShowDateSelect={setShowEndDateSelect}
                  date={endDate}
                  setDate={setEndDate}
                  time={endTime}
                  setTime={setEndTime}
                  allDay={allDay}
                  selectedPeriod={selectedPeriod}
                />
              </div>
              {dateTimeError && (
                <p className="record-error" role="alert">
                  종료는 시작과 같거나 이후여야 해요.
                </p>
              )}
            </section>
          )}
          <div className="record-field">
            <div className="record-field-heading">
              <label htmlFor="memo-content">메모 내용</label>
              <span className="record-counter">{content.length} / 100</span>
            </div>
            <textarea
              id="memo-content"
              value={content}
              onChange={(event) => {
                setContent(event.target.value);
                setContentError(false);
              }}
              maxLength={100}
              placeholder="메모를 입력하세요"
              aria-invalid={contentError}
              aria-describedby={contentError ? "memo-content-error" : undefined}
            />
            {contentError && (
              <p className="record-error" id="memo-content-error" role="alert">
                메모 내용을 입력해 주세요.
              </p>
            )}
          </div>
          {isDay && (
            <fieldset className="record-field">
              <legend>달력 표시 색상</legend>
              <Palette
                selectedColorId={selectedColorId}
                setSelectedColorId={setSelectedColorId}
              />
            </fieldset>
          )}
        </div>
      }
      footer={
        <RecordActions
          onDelete={isEdit ? removeMemo : undefined}
          deletePrompt={
            memo?.isLinked
              ? "연결된 메모를 모두 삭제할까요?"
              : "메모를 삭제할까요?"
          }
          onClose={onClose}
          onSave={isEdit ? editMemo : addDetailMemo}
          pending={pending}
        />
      }
    />
  );
}
