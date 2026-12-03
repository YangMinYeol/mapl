import { useCallback } from "react";
import { usePlannerData } from "../context/PlannerDataContext";
import { formatDateYYYYMMDD } from "../util/dateUtil";
import { usePlannerList } from "./usePlannerList";

export function useMemoDataManager(user, selectedDate, currentDate) {
  const { memoApi: { fetchCalendarMemos, fetchDashboardMemos } } = usePlannerData();
  const userId = user?.id;
  const month = formatDateYYYYMMDD(currentDate);
  const dashboardQuery = useCallback(() => fetchDashboardMemos(userId, selectedDate), [fetchDashboardMemos, userId, selectedDate]);
  const calendarQuery = useCallback(() => fetchCalendarMemos(userId, month), [fetchCalendarMemos, userId, month]);
  const [dashboardDatas, loadDashboardDatas, dashboardPending] = usePlannerList(userId ? dashboardQuery : null);
  const [calendarDatas, loadCalendarDatas, calendarPending] = usePlannerList(userId ? calendarQuery : null);

  return { dashboardDatas, calendarDatas, loadDashboardDatas, loadCalendarDatas, dashboardPending, calendarPending };
}
