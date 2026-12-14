import { useEffect, useRef, useState } from "react";
import Calendar from "../components/calendar/Calendar";
import Dashboard from "../components/dashboard/Dashboard";
import { LoadError } from "../components/common/LoadFeedback";
import { useDelayedBusy } from "../hooks/useDelayedBusy";
import { TABS } from "../constants/tab";
import { usePlannerData, usePlannerUser } from "../context/PlannerDataContext";
import { useAccountBookDataManager } from "../hooks/useAccountBookDataManager";
import { useMemoDataManager } from "../hooks/useMemoDataManager";
import { formatDateYYYYMMDD } from "../util/dateUtil";
import "../styles/planner.css";

const API_URL = import.meta.env.VITE_API_URL;

function DashboardPlaceholder({ visible }) {
  return (
    <div className="planner-panels planner-placeholder-panels" aria-busy="true">
      {[0, 1].map((index) => (
        <section
          className={`planner-panel ${index === 0 ? "primary-panel" : "secondary-panel"}`}
          key={index}
        >
          {visible &&
            [0, 1, 2].map((row) => (
              <span className="mapl-placeholder" key={row} />
            ))}
        </section>
      ))}
    </div>
  );
}
export default function MainPage() {
  const { demoPeriods } = usePlannerData();
  const today = new Date();

  const [activeTab, setActiveTab] = useState(TABS.MEMO);
  const [periods, setPeriods] = useState(demoPeriods ?? []);
  const [periodError, setPeriodError] = useState(false);
  const [periodAttempt, setPeriodAttempt] = useState(0);
  const [selectedPeriods, setSelectedPeriods] = useState({});
  const defaultPeriod =
    periods.find((period) => period.name === "Day") ?? periods[0] ?? null;
  const selectedPeriod = selectedPeriods[activeTab] ?? defaultPeriod;
  const ledgerPeriod = selectedPeriods[TABS.ACCOUNTBOOK] ?? defaultPeriod;
  const [currentDate, setCurrentDate] = useState(today);
  const [selectedDate, setSelectedDate] = useState(formatDateYYYYMMDD(today));

  const user = usePlannerUser();

  // 각 탭별 데이터 매니저
  const memo = useMemoDataManager(user, selectedDate, currentDate);
  const accountBook = useAccountBookDataManager(
    user,
    selectedDate,
    currentDate,
    ledgerPeriod,
  );

  const {
    dashboardDatas,
    calendarDatas,
    loadDashboardDatas,
    loadCalendarDatas,
    dashboardState,
    calendarState,
  } = activeTab === TABS.MEMO ? memo : accountBook;

  const periodsPending = !selectedPeriod && !periodError;
  const showPeriodsLoading = useDelayedBusy(periodsPending);
  const showCalendarLoading = useDelayedBusy(calendarState.pending);
  const dashboardInitialLoad = dashboardState.pending && !dashboardState.ready;
  const showDashboardLoading = useDelayedBusy(dashboardInitialLoad);
  const monthKey = currentDate.getFullYear() * 12 + currentDate.getMonth();
  const lastReadyMonth = useRef(null);
  useEffect(() => {
    if (calendarState.ready) lastReadyMonth.current = monthKey;
  }, [calendarState.ready, monthKey]);
  const changingMonth =
    calendarState.pending &&
    lastReadyMonth.current !== null &&
    lastReadyMonth.current !== monthKey;
  const hideDateGrid =
    !calendarState.ready && (changingMonth || showCalendarLoading);

  const handleSetSelectedDate = (date) => {
    setSelectedDate(formatDateYYYYMMDD(date));
  };

  function setSelectedPeriod(period) {
    setSelectedPeriods((previous) => ({ ...previous, [activeTab]: period }));
  }

  useEffect(() => {
    if (demoPeriods) return;
    const controller = new AbortController();
    async function loadPeriods() {
      try {
        const response = await fetch(`${API_URL}/api/period`, {
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok || !Array.isArray(data) || data.length === 0)
          throw new Error("기간 정보를 불러오지 못했습니다.");
        setPeriods(data);
      } catch {
        if (!controller.signal.aborted) setPeriodError(true);
      }
    }
    loadPeriods();
    return () => controller.abort();
  }, [demoPeriods, periodAttempt]);

  return (
    <div className="planner-workspace">
      <div
        className="calendar-container planner-calendar-region"
        data-grid-hidden={hideDateGrid || undefined}
        aria-busy={calendarState.pending}
      >
        <Calendar
          calendarDatas={calendarDatas}
          loadDashboardDatas={loadDashboardDatas}
          loadCalendarDatas={loadCalendarDatas}
          currentDate={currentDate}
          setCurrentDate={setCurrentDate}
          selectedDate={selectedDate}
          setSelectedDate={handleSetSelectedDate}
          periods={periods}
          onMoreClick={(date) => {
            handleSetSelectedDate(date);
            const day = periods.find((period) => period.name === "Day");
            if (day) setSelectedPeriod(day);
          }}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />
        {showCalendarLoading && !calendarState.ready && (
          <div className="planner-calendar-loading" aria-hidden="true">
            <span className="mapl-loading-spinner" />
          </div>
        )}
        {calendarState.error && (
          <div className="planner-calendar-feedback">
            <LoadError
              message="달력 기록을 불러오지 못했어요."
              onRetry={() => void loadCalendarDatas().catch(() => {})}
            />
          </div>
        )}
      </div>
      <div
        id="planner-dashboard"
        className="dashboard-container"
        tabIndex={-1}
        aria-busy={periodsPending || dashboardState.pending}
        data-records-pending={showDashboardLoading || undefined}
        data-records-unavailable={!dashboardState.ready || undefined}
      >
        {periodError ? (
          <LoadError
            message="기간 정보를 불러오지 못했어요."
            onRetry={() => {
              setPeriodError(false);
              setPeriodAttempt((attempt) => attempt + 1);
            }}
          />
        ) : periodsPending ? (
          <DashboardPlaceholder visible={showPeriodsLoading} />
        ) : (
          <Dashboard
            applyDetachedMemos={memo.applyDetachedMemos}
            activeTab={activeTab}
            dashboardDatas={dashboardDatas}
            loadDashboardDatas={loadDashboardDatas}
            loadCalendarDatas={loadCalendarDatas}
            selectedDate={selectedDate}
            periods={periods}
            selectedPeriod={selectedPeriod}
            setSelectedPeriod={setSelectedPeriod}
            feedback={
              dashboardState.error && (
                <LoadError
                  message="대시보드 기록을 불러오지 못했어요."
                  onRetry={() => void loadDashboardDatas().catch(() => {})}
                />
              )
            }
          />
        )}
      </div>
      <span className="sr-only" role="status">
        {showCalendarLoading && "달력 기록을 불러오고 있어요. "}
        {(showPeriodsLoading || showDashboardLoading) &&
          "대시보드를 불러오고 있어요."}
      </span>
    </div>
  );
}
