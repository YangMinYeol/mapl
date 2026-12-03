import { useEffect, useRef, useState } from "react";
import { useModal } from "../../context/ModalContext";
import { useErrorHandler } from "../../hooks/useErrorHandler";
import { LoginExpiredError } from "../../util/error";
import ModalLayout from "./modal/ModalLayout";

export default function AlertModal() {
  const {
    modalOpen,
    modalMessage,
    subMessage,
    modalType,
    closeModal,
    onYes,
    onNo,
    confirmLabels,
  } = useModal();

  const handleError = useErrorHandler();
  const isConfirm = modalType === "confirm";
  const showChoices = isConfirm && confirmLabels;
  const pendingLabel = showChoices ? confirmLabels.pending : undefined;
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState("");
  const running = useRef(false);
  useEffect(() => { setFailure(""); }, [modalOpen, modalMessage]);
  async function confirm(callback) {
    if (running.current) return;
    if (pendingLabel && callback === onYes) {
      running.current = true;
      setPending(true);
      setFailure("");
      try {
        await callback?.();
        closeModal();
      } catch (error) {
        if (!(error instanceof LoginExpiredError) && error?.name !== "AbortError") {
          setFailure(error.message || "처리하지 못했어요. 다시 시도해 주세요.");
        }
      } finally {
        running.current = false;
        setPending(false);
      }
      return;
    }
    closeModal();
    try {
      await callback?.();
    } catch (error) {
      handleError(error);
    }
  }

  return (
    <ModalLayout
      notice
      isOpen={modalOpen}
      onClose={closeModal}
      isLoading={pending && Boolean(pendingLabel)}
      loadingInFooter
      title={isConfirm ? "확인" : "알림"}
      headingIcon={
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          {isConfirm ? <path d="m5 12 4 4 10-9" /> : (
            <>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v5m0-8.4v.2" />
            </>
          )}
        </svg>
      }
      content={
        <div className="planner-notice-message">
          <p>{modalMessage}</p>
          {subMessage && <p className="planner-notice-description">{subMessage}</p>}
          {failure && <p className="record-error" role="alert">{failure}</p>}
        </div>
      }
      footer={<div className="record-actions planner-notice-actions">
        {showChoices && (
          <>
            <button type="button" className="mapl-button mapl-button-outline" onClick={closeModal} disabled={pending}>취소</button>
            {confirmLabels.no && <button type="button" className="mapl-button mapl-button-outline" onClick={() => confirm(onNo)} disabled={pending}>{confirmLabels.no}</button>}
          </>
        )}
        <button
          type="button"
          className={pendingLabel ? "mapl-button mapl-button-danger" : "mapl-button"}
          onClick={isConfirm ? () => confirm(onYes) : closeModal}
          disabled={pending && Boolean(pendingLabel)}
        >
          {pending && pendingLabel ? pendingLabel : showChoices ? confirmLabels.yes : isConfirm ? "예" : "확인"}
        </button>
        {isConfirm && !showChoices && (
          <button type="button" className="mapl-button mapl-button-outline" onClick={() => confirm(onNo)}>아니오</button>
        )}
      </div>
      }
    />
  );
}
