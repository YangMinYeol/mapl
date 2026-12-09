import { useRef, useState } from "react";
import { useModal } from "../../context/ModalContext";
import { getActionError } from "../../util/error";
import ModalLayout from "./modal/ModalLayout";
import BusyButton from "./BusyButton";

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
    version,
    notify,
  } = useModal();

  const isConfirm = modalType === "confirm";
  const showChoices = isConfirm && confirmLabels;
  const waitsForAction = Boolean(showChoices && confirmLabels.pending);
  const isDanger =
    showChoices &&
    (confirmLabels.danger ||
      (waitsForAction && !confirmLabels.no && confirmLabels.yes === "삭제"));
  const [job, setJob] = useState(null);
  const running = useRef(null);
  const modalVersion = version.current;
  const pending = job?.version === modalVersion;
  function showFailure(error) {
    const message = getActionError(
      error,
      "처리하지 못했어요. 다시 시도해 주세요.",
    );
    if (message) notify(message, "error");
  }

  async function confirm(callback, choice) {
    if (running.current?.version === modalVersion) return;
    if (waitsForAction && callback) {
      const current = { version: modalVersion, choice };
      running.current = current;
      setJob(current);
      try {
        await callback();
        if (version.current === current.version) closeModal();
      } catch (error) {
        if (version.current === current.version) {
          (confirmLabels.onError ?? showFailure)(error);
        }
      } finally {
        if (running.current === current) running.current = null;
        setJob((job) => (job === current ? null : job));
      }
      return;
    }
    closeModal();
    try {
      await callback?.();
    } catch (error) {
      showFailure(error);
    }
  }

  return (
    <ModalLayout
      notice
      isOpen={modalOpen}
      onClose={closeModal}
      isLoading={pending}
      loadingInFooter
      title={isConfirm ? "확인" : "알림"}
      headingIcon={
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {isConfirm ? (
            <path d="m5 12 4 4 10-9" />
          ) : (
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
          {subMessage && (
            <p className="planner-notice-description">{subMessage}</p>
          )}
        </div>
      }
      footer={
        <div className="record-actions planner-notice-actions">
          {showChoices && (
            <>
              <button
                type="button"
                className="mapl-button mapl-button-outline"
                onClick={closeModal}
                disabled={pending}
              >
                취소
              </button>
              {confirmLabels.no && (
                <BusyButton
                  className="mapl-button mapl-button-outline"
                  onClick={() => confirm(onNo, "no")}
                  disabled={pending}
                  busy={pending && job.choice === "no"}
                >
                  {confirmLabels.no}
                </BusyButton>
              )}
            </>
          )}
          <BusyButton
            type="button"
            className={
              isDanger ? "mapl-button mapl-button-danger" : "mapl-button"
            }
            onClick={isConfirm ? () => confirm(onYes, "yes") : closeModal}
            disabled={pending}
            busy={pending && job.choice === "yes"}
          >
            {showChoices ? confirmLabels.yes : isConfirm ? "예" : "확인"}
          </BusyButton>
          {isConfirm && !showChoices && (
            <button
              type="button"
              className="mapl-button mapl-button-outline"
              onClick={() => confirm(onNo)}
            >
              아니오
            </button>
          )}
        </div>
      }
    />
  );
}
