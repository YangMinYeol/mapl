import BusyButton from "../common/BusyButton";
import { useContext, useEffect, useRef, useState } from "react";
import { verifyPassword } from "../../api/user";
import { useModal } from "../../context/ModalContext";
import { UserContext } from "../../context/UserContext";
import { useErrorHandler } from "../../hooks/useErrorHandler";

export function PasswordCheck({ onVerified }) {
  const { user } = useContext(UserContext);
  const [password, setPassword] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const checking = useRef(null);
  const { openModal } = useModal();
  const handleError = useErrorHandler();
  useEffect(() => () => checking.current?.abort(), []);

  const handlePasswordCheck = async (event) => {
    event.preventDefault();
    if (checking.current) return;
    if (!password) {
      openModal("비밀번호를 입력해 주세요.");
      return;
    }
    const controller = new AbortController();
    checking.current = controller;
    setIsChecking(true);
    try {
      const { verification } = await verifyPassword(
        password,
        controller.signal,
      );
      controller.signal.throwIfAborted();
      onVerified(verification);
    } catch (error) {
      handleError(error);
    } finally {
      checking.current = null;
      if (!controller.signal.aborted) setIsChecking(false);
    }
  };

  return (
    <form
      className="profile-form profile-check"
      onSubmit={handlePasswordCheck}
      aria-busy={isChecking}
    >
      <section className="profile-check-card">
        <h2>계정 확인</h2>
        <div className="profile-check-fields">
          <label htmlFor="check-id">아이디</label>
          <input
            id="check-id"
            className="mapl-input"
            value={user.userId}
            readOnly
          />
          <label htmlFor="current-password">현재 비밀번호</label>
          <input
            id="current-password"
            className="mapl-input"
            type="password"
            autoComplete="current-password"
            value={password}
            readOnly={isChecking}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
      </section>
      <div className="profile-actions">
        <BusyButton className="mapl-button" type="submit" busy={isChecking}>
          확인
        </BusyButton>
      </div>
    </form>
  );
}
