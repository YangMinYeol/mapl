import { TAG_TYPE } from "../constants/tag.js";
import { formatDateYYYYMMDD, formatHolidayDate } from "./dateUtil.js";

export function createCalendarTagMap(weeks) {
  const tagsByDate = {};
  for (const week of weeks) {
    for (const date of week) tagsByDate[formatDateYYYYMMDD(date)] = [];
  }
  return tagsByDate;
}

export function getHolidayNames(holidays = []) {
  const names = {};
  for (const { locdate, dateName, isHoliday } of holidays) {
    if (!locdate || !dateName || isHoliday === "N") continue;
    const key = formatHolidayDate(locdate);
    names[key] ??= new Set();
    names[key].add(dateName);
  }
  return Object.fromEntries(
    Object.entries(names).map(([key, values]) => [
      key,
      [...values].join(" · "),
    ]),
  );
}

// 기간 메모의 빈 줄은 유지한다. 넘칠 때만 마지막 줄을 +N으로 바꾸고 그 자리에 있던 태그도 센다.
export function fitCalendarTags(tagsByDate, capacity) {
  const result = {};
  for (const [date, tags] of Object.entries(tagsByDate)) {
    const visible = Array.from(
      { length: capacity },
      (_, index) => tags[index] ?? null,
    );
    const overflow = tags.slice(capacity).filter(Boolean).length;
    if (overflow > 0) {
      const hidden = overflow + (visible[capacity - 1] ? 1 : 0);
      visible[capacity - 1] = {
        id: `more-${date}`,
        content: `+${hidden}개`,
        type: TAG_TYPE.MORE,
      };
    }
    result[date] = visible;
  }
  return result;
}
