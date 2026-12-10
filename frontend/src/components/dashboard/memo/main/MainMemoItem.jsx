import {
  faClock,
  faSquare,
  faSquareCheck,
  faTrashCan,
} from "@fortawesome/free-regular-svg-icons";
import { faLink } from "@fortawesome/free-solid-svg-icons";
import IconButton from "../../../common/IconButton";
import { canPostponeMemo } from "../../../../util/memoUtil";

export default function MainMemoItem({
  memo,
  onComplete,
  onPostpone,
  onDelete,
  onEdit,
  openLinkModal,
  selectedPeriod,
  pending,
}) {
  return (
    <div className="planner-edit-row flex items-center px-1 py-1 hover:bg-mapl-hover group">
      {/* 체크박스 (완료 여부) */}
      <div className="planner-row-control flex justify-center w-1/20">
        <IconButton
          icon={memo.completed ? faSquareCheck : faSquare}
          onClick={() => onComplete(memo)}
          disabled={Boolean(pending)}
          aria-pressed={Boolean(memo.completed)}
          title={memo.completed ? "완료 취소" : "완료"}
        />
      </div>

      {/* 메모 내용 */}
      <button
        type="button"
        className={`planner-edit-target w-15/20 ${memo.completed && "line-through"} break-words`}
        onClick={() => onEdit(memo)}
        disabled={Boolean(pending)}
        aria-label={`메모 편집: ${memo.content}`}
      >
        {memo.content}
      </button>

      <div className="planner-row-control planner-row-actions ml-auto">
        {/* 링크 아이콘: 연결된 메모일 경우만 표시 */}
        {memo.isLinked && (
          <IconButton
            icon={faLink}
            tone="link"
            onClick={() => openLinkModal(memo)}
            title="연결된 메모 보기"
          />
        )}
        {canPostponeMemo(memo, selectedPeriod.name) && (
          <IconButton
            icon={faClock}
            onClick={() => onPostpone(memo)}
            title="미루기"
            disabled={Boolean(pending)}
            busy={pending === "postpone"}
          />
        )}
        {/* 삭제 아이콘 */}
        <IconButton
          icon={faTrashCan}
          tone="danger"
          onClick={() => onDelete(memo)}
          title="삭제"
          disabled={Boolean(pending)}
        />
      </div>
    </div>
  );
}
