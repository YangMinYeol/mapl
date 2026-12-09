import { useCallback } from "react";
import { startOfMonth } from "date-fns";
import { usePlannerData } from "../context/PlannerDataContext";
import { formatDateYYYYMMDD } from "../util/dateUtil";
import { usePlannerList } from "./usePlannerList";

export function useMemoDataManager(user, selectedDate, currentDate) {
  const {
    memoApi: { fetchCalendarMemos, fetchDashboardMemos },
  } = usePlannerData();
  const userId = user?.id;
  const month = formatDateYYYYMMDD(startOfMonth(currentDate));
  const dashboardQuery = useCallback(
    () => fetchDashboardMemos(userId, selectedDate),
    [fetchDashboardMemos, userId, selectedDate],
  );
  const calendarQuery = useCallback(
    () => fetchCalendarMemos(userId, month),
    [fetchCalendarMemos, userId, month],
  );
  const [
    dashboardDatas,
    loadDashboardDatas,
    dashboardState,
    updateDashboardMemos,
  ] = usePlannerList(userId ? dashboardQuery : null);
  const [calendarDatas, loadCalendarDatas, calendarState, updateCalendarMemos] =
    usePlannerList(userId ? calendarQuery : null);

  function applyDetachedMemos(ids) {
    const detached = new Set(ids);
    const update = (memos) =>
      memos.map((memo) =>
        detached.has(memo.id)
          ? { ...memo, isLinked: false, link: memo.id }
          : memo,
      );
    updateDashboardMemos(update);
    updateCalendarMemos(update);
  }

  return {
    dashboardDatas,
    calendarDatas,
    loadDashboardDatas,
    loadCalendarDatas,
    dashboardState,
    calendarState,
    applyDetachedMemos,
  };
}
