import { formatDateYYYYMMDD, getAccountBookDate } from "./dateUtil.js";
import { createCalendarTagMap, fitCalendarTags } from "./calendarTagUtil.js";

export function generateAccountBookTagMap(weeks, calendarDatas, tagMaxCount) {
  const tagsByDate = createCalendarTagMap(weeks);
  for (const item of calendarDatas) {
    const date = formatDateYYYYMMDD(getAccountBookDate(item));
    tagsByDate[date] ??= [];
    tagsByDate[date].push(item);
  }
  for (const tags of Object.values(tagsByDate))
    tags.sort(compareAccountBookTags);
  return fitCalendarTags(tagsByDate, tagMaxCount);
}

// 거래는 거래 시각이 빠른 순서로, 같은 시각이면 먼저 등록한 순서로 표시한다.
function compareAccountBookTags(a, b) {
  const occurredDiff = getAccountBookDate(a) - getAccountBookDate(b);
  if (occurredDiff !== 0) return occurredDiff;
  return new Date(a.createdAt) - new Date(b.createdAt);
}
