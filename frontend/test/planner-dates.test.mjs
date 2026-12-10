import assert from "node:assert/strict";
import test from "node:test";
import {
  formatDateByPeriod,
  formatDateYYYYMMDD,
  getCalendarRange,
  postponeDates,
  selectDayInMonth,
  setDateByPeriod,
} from "../src/util/dateUtil.js";

for (const zone of ["Asia/Seoul", "America/Los_Angeles"]) {
  test(`${zone}에서 달력 날짜와 메모 기간이 일치한다`, (t) => {
    const previousZone = process.env.TZ;
    process.env.TZ = zone;
    t.after(() => {
      if (previousZone === undefined) delete process.env.TZ;
      else process.env.TZ = previousZone;
    });
    assert.equal(Intl.DateTimeFormat().resolvedOptions().timeZone, zone);

    const week = { startDate: "2026-12-07", endDate: "2026-12-13" };
    assert.deepEqual(setDateByPeriod({ name: "Week" }, week.startDate), week);
    assert.deepEqual(setDateByPeriod({ name: "Week" }, week.endDate), week);
    assert.deepEqual(setDateByPeriod({ name: "Month" }, "2027-01-01"), {
      startDate: "2027-01-01",
      endDate: "2027-01-31",
    });
    assert.deepEqual(setDateByPeriod({ name: "Year" }, "2027-01-01"), {
      startDate: "2027-01-01",
      endDate: "2027-12-31",
    });
    assert.deepEqual(setDateByPeriod({ name: "Other" }, null), {
      startDate: null,
      endDate: null,
    });
    assert.equal(
      formatDateByPeriod("2027-01-01", "Week"),
      "2026.12.28(월) ~ 2027.01.03(일)",
    );
    assert.equal(formatDateByPeriod("2027-01-01", "Day"), "2027년 01월 01일");
    assert.equal(
      formatDateYYYYMMDD(selectDayInMonth(new Date(2027, 1, 1), "2027-01-01")),
      "2027-02-01",
    );
    assert.equal(
      formatDateYYYYMMDD(selectDayInMonth(new Date(2027, 1, 1), "2027-01-31")),
      "2027-02-28",
    );
    assert.deepEqual(getCalendarRange("2026-12-01"), {
      start: "2026-11-01",
      end: "2027-01-31",
    });

    // 서머타임이 시작되거나 끝나는 날에도 다음 날짜로 한 번만 이동한다.
    for (const [from, to] of [
      ["2026-03-08", "2026-03-09"],
      ["2026-11-01", "2026-11-02"],
    ]) {
      assert.deepEqual(postponeDates({ name: "Day" }, from), {
        newStartDate: to,
        newEndDate: to,
      });
    }
  });
}
