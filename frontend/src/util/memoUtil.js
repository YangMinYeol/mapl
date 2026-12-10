import { TAG_TYPE } from "../constants/tag.js";
import { formatDateYYYYMMDD } from "./dateUtil.js";

export function canPostponeMemo(memo, periodName) {
  if (!memo.startDate || !memo.endDate || periodName === "Other") return false;
  return (
    periodName !== "Day" ||
    formatDateYYYYMMDD(memo.startDate) === formatDateYYYYMMDD(memo.endDate)
  );
}

export const MEMO_MODAL_MODE = {
  CREATE: "create",
  EDIT: "edit",
};

// 달력에는 Day 메모만 표시하며, 시작일과 종료일이 같은지에 따라 배치 방법을 나눈다.
export function separateDailyAndRangeMemos(memos) {
  const dailyMemos = {};
  const rangeMemos = [];

  for (const memo of memos) {
    if (memo.periodId !== 1) continue;

    const key = formatDateYYYYMMDD(memo.startDate);

    if (key === formatDateYYYYMMDD(memo.endDate)) {
      if (!dailyMemos[key]) dailyMemos[key] = [];
      dailyMemos[key].push(memo);
    } else {
      rangeMemos.push(memo);
    }
  }

  return { dailyMemos, rangeMemos };
}

export function dailyMemoObjectToArray(dailyMemosObj) {
  return Object.values(dailyMemosObj).flat();
}

// 기간 메모는 시작일이 빠르고 종료일이 늦은 순서로, 하루 메모는 공휴일과 종일 항목부터 정렬한다.
export function sortMemos(memos, isDaily) {
  return memos.sort((a, b) => {
    if (isDaily) {
      if (a.type === TAG_TYPE.HOLIDAY && b.type !== TAG_TYPE.HOLIDAY) return -1;
      if (a.type !== TAG_TYPE.HOLIDAY && b.type === TAG_TYPE.HOLIDAY) return 1;

      if (a.allday && !b.allday) return -1;
      if (!a.allday && b.allday) return 1;
    } else {
      const startDateA = new Date(a.startDate);
      const startDateB = new Date(b.startDate);
      if (startDateA < startDateB) return -1;
      if (startDateA > startDateB) return 1;

      const endDateA = new Date(a.endDate);
      const endDateB = new Date(b.endDate);
      if (endDateA > endDateB) return -1;
      if (endDateA < endDateB) return 1;
    }
    // 우선순위가 같으면 시작 시간 오름차순, 종료 시간 내림차순, 등록 시각과 ID 순으로 정한다.
    if (a.startTime < b.startTime) return -1;
    if (a.startTime > b.startTime) return 1;

    if (a.endTime > b.endTime) return -1;
    if (a.endTime < b.endTime) return 1;

    const createdDateA = new Date(a.createdAt);
    const createdDateB = new Date(b.createdAt);
    if (createdDateA < createdDateB) return -1;
    if (createdDateA > createdDateB) return 1;

    if (a.id < b.id) return -1;
    if (a.id > b.id) return 1;
    return 0;
  });
}
