import { TAG_TYPE } from "../constants/tag.js";
import { formatDateYYYYMMDD, getAccountBookDate } from "./dateUtil.js";
import {
  addHolidayTags,
  createCalendarTagMap,
  fitCalendarTags,
} from "./calendarTagUtil.js";

export function generateAccountBookTagMap(
  weeks,
  calendarDatas,
  holidays,
  tagMaxCount,
) {
  const tagsByDate = createCalendarTagMap(weeks);
  addHolidayTags(tagsByDate, holidays);
  for (const item of calendarDatas) {
    const date = formatDateYYYYMMDD(getAccountBookDate(item));
    tagsByDate[date] ??= [];
    tagsByDate[date].push(item);
  }
  for (const tags of Object.values(tagsByDate))
    tags.sort(compareAccountBookTags);
  return fitCalendarTags(tagsByDate, tagMaxCount);
}

// 공휴일을 맨 앞에 두고 거래는 거래 시각이 빠른 순서로, 같은 시각이면 먼저 등록한 순서로 표시한다.
function compareAccountBookTags(a, b) {
  const holidayA = a.type === TAG_TYPE.HOLIDAY;
  const holidayB = b.type === TAG_TYPE.HOLIDAY;
  if (holidayA || holidayB) return Number(holidayB) - Number(holidayA);
  const occurredDiff = getAccountBookDate(a) - getAccountBookDate(b);
  if (occurredDiff !== 0) return occurredDiff;
  return new Date(a.createdAt) - new Date(b.createdAt);
}
