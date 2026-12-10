import { TAG_TYPE } from "../constants/tag.js";
import { formatDateYYYYMMDD } from "./dateUtil.js";
import { separateDailyAndRangeMemos, sortMemos } from "./memoUtil.js";
import {
  addHolidayTags,
  createCalendarTagMap,
  fitCalendarTags,
} from "./calendarTagUtil.js";

// 기간 메모의 줄을 먼저 확보하고 날짜별 빈 줄에 공휴일, 종일 메모, 시간 지정 메모를 배치한다.
export function buildMemoLevelMap(weeks, calendarDatas, tagMaxCount, holidays) {
  const tagsByDate = createCalendarTagMap(weeks);
  const { dailyMemos, rangeMemos } = separateDailyAndRangeMemos(calendarDatas);
  addHolidayTags(dailyMemos, holidays);
  placeRangeMemosInLevels(tagsByDate, rangeMemos);

  for (const [date, tags] of Object.entries(tagsByDate)) {
    const memos = dailyMemos[date];
    if (!memos) continue;
    let level = 0;
    for (const memo of sortMemos(memos, true)) {
      while (tags[level] !== undefined) level++;
      tags[level] = {
        ...memo,
        level,
        type: memo.type === TAG_TYPE.HOLIDAY ? memo.type : TAG_TYPE.DAILY,
      };
    }
  }
  return fitCalendarTags(tagsByDate, tagMaxCount);
}

// 화면에 보이는 기간 전체에서 비어 있는 첫 줄을 골라 날짜가 바뀌어도 같은 줄에 표시한다.
function placeRangeMemosInLevels(tagsByDate, rangeMemos) {
  const visibleDates = Object.keys(tagsByDate);
  for (const memo of sortMemos(rangeMemos, false)) {
    const start = formatDateYYYYMMDD(memo.startDate);
    const end = formatDateYYYYMMDD(memo.endDate);
    const dates = visibleDates.filter((date) => date >= start && date <= end);
    if (dates.length === 0) continue;

    let level = 0;
    while (dates.some((date) => tagsByDate[date][level] !== undefined)) level++;
    for (const date of dates) {
      tagsByDate[date][level] = { ...memo, level, type: TAG_TYPE.RANGE };
    }
  }
}
