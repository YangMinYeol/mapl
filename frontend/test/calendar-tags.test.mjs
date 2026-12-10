import assert from "node:assert/strict";
import test from "node:test";
import { buildMemoLevelMap } from "../src/util/memoTagUtil.js";
import { generateAccountBookTagMap } from "../src/util/accountBookTagUtil.js";

const first = "2026-12-01";
const second = "2026-12-02";
const weeks = [[new Date(2026, 11, 1), new Date(2026, 11, 2)]];
const holidays = [{ locdate: 20261202, seq: 1, dateName: "공휴일" }];
const ids = (tags) => tags.map((tag) => tag?.id ?? null);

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
  const layout = (limit, records = memos, days = holidays) =>
    buildMemoLevelMap(weeks, records, limit, days)[second];
  assert.deepEqual(ids(layout(4)), ["holiday-20261202-1", 2, 4, 3]);
  assert.equal(layout(3)[2].content, "+2개");
  assert.deepEqual(ids(layout(2, memos.slice(0, 2), [])), [null, 2]);
  assert.equal(layout(1, memos.slice(0, 2), [])[0].content, "+1개");
});

test("거래는 공휴일 다음에 거래 시각과 등록 시각 순서로 표시하고 넘치는 거래를 센다", () => {
  const records = [
    [1, "13:00", "12:00"],
    [2, "09:00", "11:00"],
    [3, "09:00", "10:00"],
  ].map(([id, time, created]) => ({
    id,
    occurredAt: second + "T" + time,
    createdAt: second + "T" + created,
  }));
  const layout = (limit) =>
    generateAccountBookTagMap(weeks, records, holidays, limit);
  assert.deepEqual(ids(layout(4)[second]), ["holiday-20261202-1", 3, 2, 1]);
  assert.deepEqual(layout(2)[first], [null, null]);
  assert.equal(layout(2)[second][1].content, "+3개");
});
