import { useState } from "react";
import { TABS } from "../../constants/tab";
import AccountBookDashboard from "./account-book/AccountBookDashboard";
import MemoDashboard from "./memo/MemoDashboard";

export default function Dashboard({
  activeTab,
  dashboardDatas,
  loadDashboardDatas,
  loadCalendarDatas,
  selectedDate,
  periods,
  selectedPeriod,
  setSelectedPeriod,
  feedback,
  applyDetachedMemos,
}) {
  const [chartType, setChartType] = useState(null);
  return (
    <div
      className="planner-panels"
      data-mode={activeTab === TABS.MEMO ? "memo" : "ledger"}
    >
      {activeTab === TABS.MEMO ? (
        <MemoDashboard
          applyDetachedMemos={applyDetachedMemos}
          feedback={feedback}
          dashboardDatas={dashboardDatas}
          loadDashboardDatas={loadDashboardDatas}
          loadCalendarDatas={loadCalendarDatas}
          selectedDate={selectedDate}
          periods={periods}
          selectedPeriod={selectedPeriod}
          setSelectedPeriod={setSelectedPeriod}
        />
      ) : (
        <AccountBookDashboard
          chartType={chartType}
          setChartType={setChartType}
          feedback={feedback}
          dashboardDatas={dashboardDatas}
          loadDashboardDatas={loadDashboardDatas}
          loadCalendarDatas={loadCalendarDatas}
          selectedDate={selectedDate}
          periods={periods}
          selectedPeriod={selectedPeriod}
          setSelectedPeriod={setSelectedPeriod}
        />
      )}
    </div>
  );
}
