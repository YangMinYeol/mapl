import BusyButton from "../BusyButton";
import { useModal } from "../../../context/ModalContext";

export default function RecordActions({
  onDelete,
  deletePrompt,
  onDeleteError,
  onClose,
  onSave,
  disabled,
  pending,
  saveLabel = "저장",
}) {
  const { openConfirm } = useModal();

  function handleDelete() {
    if (deletePrompt)
      openConfirm(
        deletePrompt,
        "삭제한 기록은 되돌릴 수 없어요.",
        onDelete,
        undefined,
        { yes: "삭제", pending: true, danger: true, onError: onDeleteError },
      );
    else onDelete();
  }

  return (
    <div className="record-actions">
      {onDelete && (
        <BusyButton
          type="button"
          className="record-delete mapl-button mapl-button-danger"
          onClick={handleDelete}
          disabled={Boolean(pending)}
        >
          삭제
        </BusyButton>
      )}
      <button
        className="record-cancel mapl-button mapl-button-outline"
        onClick={onClose}
        disabled={Boolean(pending)}
      >
        취소
      </button>
      <BusyButton
        className="mapl-button"
        onClick={onSave}
        disabled={disabled || Boolean(pending)}
        busy={pending === "save"}
      >
        {saveLabel}
      </BusyButton>
    </div>
  );
}
