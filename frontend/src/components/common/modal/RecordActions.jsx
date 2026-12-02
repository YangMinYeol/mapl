import { useModal } from "../../../context/ModalContext";

export default function RecordActions({ onDelete, deletePrompt, onClose, onSave, disabled, saveLabel = "저장" }) {
  const { openConfirm } = useModal();

  function handleDelete() {
    if (deletePrompt) openConfirm(deletePrompt, "삭제한 기록은 되돌릴 수 없어요.", onDelete);
    else onDelete();
  }

  return (
    <div className="record-actions">
      {onDelete && (
        <button type="button" className="record-delete mapl-button mapl-button-danger" onClick={handleDelete}>
          삭제
        </button>
      )}
      <button className="record-cancel mapl-button mapl-button-outline" onClick={onClose}>취소</button>
      <button className="mapl-button" onClick={onSave} disabled={disabled}>
        {saveLabel}
      </button>
    </div>
  );
}
