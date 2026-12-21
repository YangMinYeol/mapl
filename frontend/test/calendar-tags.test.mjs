import assert from "node:assert/strict";
import { getHolidayNames } from "../src/util/calendarTagUtil.js";
import test from "node:test";
import { buildMemoLevelMap } from "../src/util/memoTagUtil.js";
import { generateAccountBookTagMap } from "../src/util/accountBookTagUtil.js";

const first = "2026-12-01";
const second = "2026-12-02";
const weeks = [[new Date(2026, 11, 1), new Date(2026, 11, 2)]];

const ids = (tags) => tags.map((tag) => tag?.id ?? null);

test("같은 날 공휴일은 날짜 옆에 중복 없이 표시한다", () => {
  const holiday = { locdate: 20261202, dateName: "어린이날", isHoliday: "Y" };
  const names = getHolidayNames([
    holiday,
    holiday,
    { ...holiday, dateName: "부처님오신날" },
    { ...holiday, isHoliday: "N", dateName: "기념일" },
  ]);
  assert.equal(names[second], "어린이날 · 부처님오신날");
});

test("기간 메모가 전날부터 이어진 줄을 유지하고 하루 메모가 빈 줄을 채운다", () => {
  const memos = [
    { id: 1, periodId: 1, startDate: "2026-11-30", endDate: first },
    { id: 2, periodId: 1, startDate: first, endDate: second },
    {
      id: 3,
      periodId: 1,
      startDate: second,
      endDate: second,
      startTime: "09:00",
    },
    { id: 4, periodId: 1, startDate: second, endDate: second, allday: true },
  ];
  const layout = (limit, records = memos) =>
    buildMemoLevelMap(weeks, records, limit)[second];
  assert.deepEqual(ids(layout(3)), [4, 2, 3]);
  assert.equal(layout(2)[1].content, "+2개");
  assert.deepEqual(ids(layout(2, memos.slice(0, 2))), [null, 2]);
  assert.equal(layout(1, memos.slice(0, 2))[0].content, "+1개");
});

test("거래는 거래 시각과 등록 시각 순서로 표시하고 넘치는 거래를 센다", () => {
  const records = [
    [1, "13:00", "12:00"],
    [2, "09:00", "11:00"],
    [3, "09:00", "10:00"],
  ].map(([id, time, created]) => ({
    id,
    occurredAt: second + "T" + time,
    createdAt: second + "T" + created,
  }));
  const layout = (limit) => generateAccountBookTagMap(weeks, records, limit);
  assert.deepEqual(ids(layout(3)[second]), [3, 2, 1]);
  assert.deepEqual(layout(2)[first], [null, null]);
  assert.equal(layout(2)[second][1].content, "+2개");
});
