import { ACCOUNT_TYPE_FILTER } from "../../../util/accountBookUtil";
import { formatDateByPeriod } from "../../../util/dateUtil";

export default function AccountBookDashboardHeader({
  filterType,
  setFilterType,
  selectedDate,
  selectedPeriod,
}) {
  const date = formatDateByPeriod(selectedDate, selectedPeriod.name, true);

  return (
    <div className="ledger-header">
      <div
        className="ledger-filters ledger-filters--three"
        role="group"
        aria-label="가계부 내역 필터"
      >
        {ACCOUNT_TYPE_FILTER.map(({ label, value }) => (
          <button
            key={value}
            type="button"
            aria-pressed={filterType === value}
            onClick={() => setFilterType(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="dashboard-header-right ledger-date-heading">
        <span className="ledger-date-value">{date}</span>
        <span
          className="mapl-placeholder ledger-date-skeleton"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
