import { useState } from "react";
import { LINKED_MEMO } from "../../constants/messages";
import { TAG_TYPE } from "../../constants/tag";
import { useModal } from "../../context/ModalContext";
import {
  getWeekDates,
  handleDateClick,
} from "../../util/calendarUtil";
import { buildMemoLevelMap } from "../../util/memoTagUtil";
import { MEMO_MODAL_MODE } from "../../util/memoUtil";
import MemoModal from "../memo/MemoModal";
import CalendarDate from "./CalendarDate";
import MemoTag from "./MemoTag";

export default function MemoCalendarDate({
  holidays,
  currentDate,
  selectedDate,
  setSelectedDate,
  calendarDatas,
  loadDashboardDatas,
  loadCalendarDatas,
  periods,
  tagMaxCount,
  onTagCapacityChange,
  setSelectedPeriod,
}) {
  const weeks = getWeekDates(currentDate);
  const [selectedItem, setSelectedItem] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { openConfirm } = useModal();

  const tagMap = buildMemoLevelMap(weeks, calendarDatas, tagMaxCount, holidays);

  function handleTagClick(memo) {
    if (memo.type === TAG_TYPE.HOLIDAY || !periods.length) return;

    if (memo.isLinked) {
      openConfirm(LINKED_MEMO.TITLE, LINKED_MEMO.EDIT_CONFIRM, () => {
        setSelectedItem(memo);
        setIsModalOpen(true);
      });
    } else {
      setSelectedItem(memo);
      setIsModalOpen(true);
    }
  }

  return (
    <CalendarDate
      weeks={weeks}
      selectedDate={selectedDate}
      currentDate={currentDate}
      holidays={holidays}
      tagMap={tagMap}
      tagMaxCount={tagMaxCount}
      onTagCapacityChange={onTagCapacityChange}
      onDateClick={(date) =>
        handleDateClick(date, setSelectedDate, setSelectedPeriod, periods)
      }
      onTagClick={handleTagClick}
      TagComponent={MemoTag}
      ModalComponent={MemoModal}
      modalProps={{
        selectedDate,
        memo: selectedItem,
        mode: MEMO_MODAL_MODE.EDIT,
        loadDashboardDatas,
        loadCalendarDatas,
        selectedPeriod: periods[0],
      }}
      isModalOpen={isModalOpen}
      closeModal={() => {
        setSelectedItem(null);
        setIsModalOpen(false);
      }}
    />
  );
}
