import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  faCircleCheck,
  faCircleExclamation,
  faCircleInfo,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

const ModalContext = createContext();
const toastIcons = { info: faCircleInfo, success: faCircleCheck };

export function useModal() {
  return useContext(ModalContext);
}

export function ModalProvider({ children }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMessage, setModalMessage] = useState("");
  const [subMessage, setSubMessage] = useState("");
  const [modalType, setModalType] = useState("alert"); //alert  | confirm
  const [onClose, setOnClose] = useState(null);
  const [onYes, setOnYes] = useState(null);
  const [onNo, setOnNo] = useState(null);
  const [confirmLabels, setConfirmLabels] = useState(null);
  const version = useRef(0);
  const sessionNotice = useRef(false);
  const [toast, setToast] = useState(null);
  const toastVersion = useRef(0);
  const notify = useCallback((message, tone = "info") => {
    if (!sessionNotice.current)
      setToast({ message, tone, id: ++toastVersion.current });
  }, []);

  function dismissToast() {
    setToast((current) =>
      current && !current.closing ? { ...current, closing: true } : current,
    );
  }

  useEffect(() => {
    if (!toast) return;
    const timer = toast.closing
      ? window.setTimeout(
          () => setToast((current) => (current === toast ? null : current)),
          180,
        )
      : window.setTimeout(dismissToast, toast.tone === "success" ? 3000 : 5500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function openModal(message, onCloseCallback = null, subMessage = "") {
    if (sessionNotice.current) return;
    showNotice(message, onCloseCallback, subMessage);
  }

  function openSessionNotice(message, onCloseCallback, subMessage) {
    if (sessionNotice.current) return;
    sessionNotice.current = true;
    setToast(null);
    showNotice(message, onCloseCallback, subMessage);
  }

  function showNotice(message, onCloseCallback, subMessage) {
    version.current++;
    setModalMessage(message);
    setSubMessage(subMessage);
    setModalType("alert");
    setModalOpen(true);
    setOnClose(() => onCloseCallback);
  }

  function openConfirm(
    message,
    subMessage = "",
    onYesCallback,
    onNoCallback,
    labels = null,
  ) {
    if (sessionNotice.current) return;
    version.current++;
    setOnClose(null);
    setModalMessage(message);
    setSubMessage(subMessage);
    setModalType("confirm");
    setModalOpen(true);
    setOnYes(() => onYesCallback);
    setOnNo(() => onNoCallback);
    setConfirmLabels(labels);
  }

  function closeModal() {
    if (onClose) {
      onClose();
    }
    setModalOpen(false);
  }

  return (
    <ModalContext.Provider
      value={{
        modalOpen,
        modalMessage,
        subMessage,
        modalType,
        setModalOpen,
        openModal,
        openSessionNotice,
        openConfirm,
        closeModal,
        onYes,
        onNo,
        confirmLabels,
        version,
        notify,
      }}
    >
      {children}
      {toast && (
        <div
          key={toast.id}
          className="mapl-toast"
          data-tone={toast.tone}
          data-closing={toast.closing || undefined}
        >
          <FontAwesomeIcon
            icon={toastIcons[toast.tone] ?? faCircleExclamation}
            aria-hidden="true"
          />
          <span role={toast.tone === "error" ? "alert" : "status"}>
            {toast.message}
          </span>
          <button
            type="button"
            className="mapl-toast-close"
            aria-label="토스트 닫기"
            onClick={dismissToast}
          >
            <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
          </button>
        </div>
      )}
    </ModalContext.Provider>
  );
}
