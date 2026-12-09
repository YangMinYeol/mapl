import { useCallback } from "react";
import { startOfMonth } from "date-fns";
import { usePlannerData } from "../context/PlannerDataContext";
import { formatDateYYYYMMDD, setDateByPeriod } from "../util/dateUtil";
import { usePlannerList } from "./usePlannerList";

export function useAccountBookDataManager(
  user,
  selectedDate,
  currentDate,
  selectedPeriod,
) {
  const {
    ledgerApi: { fetchCalendarAccountBooks, fetchDashboardAccountBooks },
  } = usePlannerData();
  const userId = user?.id;
  const month = formatDateYYYYMMDD(startOfMonth(currentDate));
  const dashboardQuery = useCallback(() => {
    const { startDate, endDate } = setDateByPeriod(
      selectedPeriod,
      selectedDate,
    );
    return fetchDashboardAccountBooks(userId, startDate, endDate);
  }, [fetchDashboardAccountBooks, userId, selectedDate, selectedPeriod]);
  const calendarQuery = useCallback(
    () => fetchCalendarAccountBooks(userId, month),
    [fetchCalendarAccountBooks, userId, month],
  );
  const [dashboardDatas, loadDashboardDatas, dashboardState] = usePlannerList(
    userId && selectedPeriod?.name ? dashboardQuery : null,
  );
  const [calendarDatas, loadCalendarDatas, calendarState] = usePlannerList(
    userId ? calendarQuery : null,
  );

  return {
    dashboardDatas,
    calendarDatas,
    loadDashboardDatas,
    loadCalendarDatas,
    dashboardState,
    calendarState,
  };
}
