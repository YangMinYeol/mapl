import BusyButton from "../common/BusyButton";
import { useContext, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { deleteAccount, updateProfile } from "../../api/user";
import NicknameField from "./NicknameField";
import { useModal } from "../../context/ModalContext";
import { UserContext } from "../../context/UserContext";
import { useErrorHandler } from "../../hooks/useErrorHandler";
import { EMAIL_REGEX, PASSWORD_REGEX } from "../../util/userUtil";

export function ProfileEdit({ verification, onRecheck }) {
  const { user, logout } = useContext(UserContext);
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [email, setEmail] = useState(user.email);
  const [isSaving, setIsSaving] = useState(false);
  const saving = useRef(false);
  const { openModal, openConfirm } = useModal();
  const handleError = useErrorHandler();
  // 로그아웃
  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const validateProfileFields = () => {
    const errors = {};

    if (!password) {
      errors.password = "변경할 비밀번호를 입력해 주세요.";
    } else if (!PASSWORD_REGEX.test(password)) {
      errors.password =
        "비밀번호는 영문, 숫자, 특수문자를 포함하여 8~15자여야 합니다.";
    }

    if (!passwordConfirm) {
      errors.passwordConfirm = "변경할 비밀번호를 한 번 더 입력해 주세요.";
    } else if (password !== passwordConfirm) {
      errors.passwordConfirm = "비밀번호가 일치하지 않습니다.";
    }

    if (!email) {
      errors.email = "이메일을 입력해 주세요.";
    } else if (!EMAIL_REGEX.test(email)) {
      errors.email = "올바른 이메일 형식이 아닙니다.";
    }

    return errors;
  };

  // 회원정보수정
  const handleProfileUpdate = async (event) => {
    event.preventDefault();
    if (saving.current) return;

    const firstError = Object.values(validateProfileFields())[0];
    if (firstError) {
      openModal(firstError);
      return;
    }

    saving.current = true;
    setIsSaving(true);
    let completed = false;
    try {
      await updateProfile({ password, email }, verification);
      completed = true;

      openModal(
        "회원정보를 저장했어요.",
        handleLogout,
        "다시 로그인해 주세요.",
      );
    } catch (error) {
      if (error.type === "PROFILE_VERIFICATION_REQUIRED") onRecheck();
      handleError(error);
    } finally {
      if (!completed) {
        saving.current = false;
        setIsSaving(false);
      }
    }
  };

  // 회원 탈퇴
  const handleDeleteAccount = () => {
    openConfirm(
      "회원 탈퇴를 진행할까요?",
      "삭제한 계정에 대한 정보는 복구할 수 없습니다. 해당 계정으로 입력한 모든 정보가 삭제됩니다.",
      async () => {
        try {
          await deleteAccount(verification);
        } catch (error) {
          if (error.type === "PROFILE_VERIFICATION_REQUIRED") onRecheck();
          throw error;
        }
        handleLogout();
      },
      undefined,
      { yes: "탈퇴", pending: true, danger: true },
    );
  };

  if (user.socialOnly) {
    return (
      <div className="profile-form profile-register">
        <section className="profile-section">
          <NicknameField />
        </section>
        <div className="profile-actions">
          <button
            className="mapl-button mapl-button-danger"
            type="button"
            onClick={handleDeleteAccount}
          >
            회원 탈퇴
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="profile-form profile-register"
      onSubmit={handleProfileUpdate}
      aria-busy={isSaving}
    >
      <section className="profile-section">
        <h2>기본 정보</h2>
        <NicknameField verification={verification} onRecheck={onRecheck} />
        <div className="profile-field">
          <label htmlFor="userId">아이디</label>
          <input
            id="userId"
            className="mapl-input"
            value={user.userId}
            readOnly
          />
        </div>
        <div className="profile-field">
          <label htmlFor="email">이메일</label>
          <input
            id="email"
            className="mapl-input"
            value={email ?? ""}
            readOnly={isSaving}
            onChange={(event) => setEmail(event.target.value)}
            maxLength={100}
          />
        </div>
      </section>
      <section className="profile-section">
        <h2>비밀번호</h2>
        <div className="profile-field">
          <label htmlFor="password">비밀번호</label>
          <input
            id="password"
            className="mapl-input"
            type="password"
            autoComplete="new-password"
            value={password}
            readOnly={isSaving}
            onChange={(event) => setPassword(event.target.value)}
            maxLength={15}
          />
        </div>
        <div className="profile-field">
          <label htmlFor="passwordConfirm">비밀번호 확인</label>
          <input
            id="passwordConfirm"
            className="mapl-input"
            type="password"
            autoComplete="new-password"
            value={passwordConfirm}
            readOnly={isSaving}
            onChange={(event) => setPasswordConfirm(event.target.value)}
            maxLength={15}
          />
        </div>
      </section>
      <div className="profile-actions">
        {user.role !== "admin" && (
          <button
            className="mapl-button mapl-button-danger"
            type="button"
            onClick={handleDeleteAccount}
            disabled={isSaving}
          >
            회원 탈퇴
          </button>
        )}
        <BusyButton className="mapl-button" type="submit" busy={isSaving}>
          저장
        </BusyButton>
      </div>
    </form>
  );
}
