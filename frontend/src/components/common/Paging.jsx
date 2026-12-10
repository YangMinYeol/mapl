import {
  faAngleRight,
  faAnglesRight,
  faAngleLeft,
  faAnglesLeft,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

export default function Paging({ currentPage, totalPages, onPageChange }) {
  if (totalPages < 2) return null;

  const MAX_PAGES = 5;
  const startPage = Math.max(
    1,
    Math.min(
      totalPages - MAX_PAGES + 1,
      currentPage - Math.floor(MAX_PAGES / 2),
    ),
  );
  const endPage = Math.min(totalPages, startPage + MAX_PAGES - 1);
  const pageNumbers = [];

  for (let i = startPage; i <= endPage; i++) {
    pageNumbers.push(i);
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {/* 처음 페이지 */}
      <PageButton
        icon={faAnglesLeft}
        label="첫 페이지"
        disabled={currentPage === 1}
        onClick={() => onPageChange(1)}
      />
      {/* 이전 페이지 */}
      <PageButton
        icon={faAngleLeft}
        label="이전 페이지"
        disabled={currentPage === 1}
        onClick={() => onPageChange(currentPage - 1)}
      />
      {pageNumbers.map((num) => (
        <button
          key={num}
          type="button"
          aria-current={currentPage === num ? "page" : undefined}
          onClick={() => onPageChange(num)}
          className={`grid h-8 min-w-7 place-items-center rounded-md px-1 text-xs tabular-nums cursor-pointer
          ${currentPage === num ? "bg-deep-green font-semibold text-mapl-on-ink" : "text-deep-green hover:bg-mapl-hover"}`}
        >
          {num}
        </button>
      ))}
      {/* 다음 페이지 */}
      <PageButton
        icon={faAngleRight}
        label="다음 페이지"
        disabled={currentPage === totalPages}
        onClick={() => onPageChange(currentPage + 1)}
      />
      {/* 마지막 페이지 */}
      <PageButton
        icon={faAnglesRight}
        label="마지막 페이지"
        disabled={currentPage === totalPages}
        onClick={() => onPageChange(totalPages)}
      />
    </div>
  );
}

function PageButton({ icon, label, onClick, disabled }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid h-8 w-7 place-items-center rounded-md text-deep-green enabled:cursor-pointer enabled:hover:bg-mapl-hover disabled:opacity-35"
    >
      <FontAwesomeIcon icon={icon} size="xs" />
    </button>
  );
}
