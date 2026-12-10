export default function RecordSkeleton({ ledger = false }) {
  return (
    <div className="planner-record-skeleton" aria-hidden="true">
      {Array.from({ length: 16 }, (_, row) => (
        <div
          className={
            ledger
              ? "ledger-row planner-ledger-skeleton-row"
              : "planner-memo-skeleton-row"
          }
          key={row}
        >
          <span className="mapl-placeholder" />
          <span className="mapl-placeholder" />
          {ledger && <span className="mapl-placeholder" />}
        </div>
      ))}
    </div>
  );
}
