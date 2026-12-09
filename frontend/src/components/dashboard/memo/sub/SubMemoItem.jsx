import { faSquare, faSquareCheck } from "@fortawesome/free-regular-svg-icons";
import { faLink } from "@fortawesome/free-solid-svg-icons";
import IconButton from "../../../common/IconButton";

export default function SubMemoItem({
  memo,
  checked,
  onToggle,
  openLinkModal,
  onEdit,
}) {
  return (
    <div className="planner-edit-row flex items-center px-1 py-1 hover:bg-mapl-hover group">
      <div className="planner-row-control flex justify-center w-1/20">
        {onToggle && (
          <IconButton
            icon={checked ? faSquareCheck : faSquare}
            onClick={onToggle}
            title={checked ? "선택 해제" : "가져올 메모 선택"}
          />
        )}
      </div>
      <button
        type="button"
        className="planner-edit-target break-words w-16/20"
        onClick={onEdit}
        aria-label={`메모 편집: ${memo.content}`}
      >
        {memo.content}
      </button>
      <div className="planner-row-control grid grid-cols-3 w-3/20">
        {/* Link */}
        {memo.isLinked && (
          <IconButton
            icon={faLink}
            tone="link"
            onClick={() => openLinkModal(memo)}
            title="연결된 메모 보기"
          />
        )}
      </div>
    </div>
  );
}
