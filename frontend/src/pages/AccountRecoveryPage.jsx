import { useContext, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import BusyButton from "../components/common/BusyButton";
import FloatingLabelInput from "../components/common/FloatingLabelInput";
import Logo from "../components/common/Logo";
import { UserContext } from "../context/UserContext";
import { EMAIL_REGEX, PASSWORD_REGEX } from "../util/userUtil";
import "./login.css";

const titles = {
  id: "아이디 찾기",
  password: "비밀번호 찾기",
  reset: "새 비밀번호 설정",
};
const api = import.meta.env.VITE_API_URL;

export default function AccountRecoveryPage({ mode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useContext(UserContext);
  const token = new URLSearchParams(location.hash.slice(1)).get("token");
  const [email, setEmail] = useState("");
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [retryAt, setRetryAt] = useState(null);
  const [foundId, setFoundId] = useState("");
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const isReset = mode === "reset";
  const validLink = /^[A-Za-z0-9_-]{43}$/.test(token ?? "");
  const dailyLimitReached = mode === "password" && retryAt !== null;

  useEffect(() => {
    if (retryAt === null) return;
    const timeout = window.setTimeout(
      () => {
        setRetryAt(null);
        setError("");
      },
      Math.max(0, retryAt - Date.now()),
    );
    return () => window.clearTimeout(timeout);
  }, [retryAt]);

  async function submit(event) {
    event.preventDefault();
    if (busy.current || dailyLimitReached || (isReset && !validLink)) return;
    setError("");
    if (
      isReset &&
      (!PASSWORD_REGEX.test(password) || password !== confirmation)
    ) {
      setError(
        password !== confirmation
          ? "비밀번호가 일치하지 않아요."
          : "영문, 숫자, 특수문자를 포함해 8~15자로 입력해 주세요.",
      );
      return;
    }
    if (
      !isReset &&
      (!EMAIL_REGEX.test(email.trim()) ||
        (mode === "password" && !userId.trim()))
    ) {
      setError(
        mode === "id"
          ? "등록한 이메일을 확인해 주세요."
          : "입력한 아이디와 이메일을 확인해 주세요.",
      );
      return;
    }
    busy.current = true;
    setPending(true);
    try {
      const response = await fetch(
        `${api}/api/user/recovery/${isReset ? "reset" : "request"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isReset
              ? { token, password }
              : { mode, email: email.trim(), userId: userId.trim() },
          ),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (mode === "password" && data.code === "DAILY_MAIL_LIMIT") {
        const resetTime = Date.parse(data.retryAt);
        if (Number.isFinite(resetTime)) setRetryAt(resetTime);
      }
      if (!response.ok)
        throw new Error(
          data.message ?? "요청을 완료하지 못했어요. 다시 시도해 주세요.",
        );
      if (mode === "id") {
        setFoundId(data.userId);
        return;
      }
      if (isReset) logout();
      navigate("/login", {
        replace: true,
        state: { recoveryNotice: data.message },
      });
    } catch (failure) {
      setError(failure.message);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <main className="login-page login-page-single account-recovery-page">
      <Logo />
      <section
        className="login-sheet social-login-sheet"
        aria-labelledby="account-recovery-title"
      >
        <h1 id="account-recovery-title">{titles[mode]}</h1>
        {!isReset && (
          <p className="social-login-hint account-recovery-hint">
            일반 회원만 이용할 수 있어요.
            <br />
            구글·카카오 회원은 가입한 방식으로 로그인해 주세요.
          </p>
        )}
        {mode === "id" && foundId ? (
          <p role="status">
            찾은 아이디는 <strong>{foundId}</strong>예요.
          </p>
        ) : isReset && !validLink ? (
          <p role="alert" className="mapl-field-error">
            메일에 있는 비밀번호 재설정 링크를 확인해 주세요.
          </p>
        ) : (
          <form onSubmit={submit} aria-busy={pending} noValidate>
            {mode === "password" && (
              <FloatingLabelInput
                id="recovery-id"
                text="아이디"
                type="text"
                autoComplete="username"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                width="w-full"
                required
                readOnly={pending}
              />
            )}
            {!isReset && (
              <FloatingLabelInput
                id="recovery-email"
                text="등록 이메일"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                width="w-full"
                required
                readOnly={pending}
              />
            )}
            {isReset && (
              <>
                <FloatingLabelInput
                  id="reset-password"
                  text="새 비밀번호"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  width="w-full"
                  required
                  readOnly={pending}
                  isPassword
                />
                <FloatingLabelInput
                  id="reset-confirm"
                  text="새 비밀번호 확인"
                  type="password"
                  autoComplete="new-password"
                  value={confirmation}
                  onChange={(e) => setConfirmation(e.target.value)}
                  width="w-full"
                  required
                  readOnly={pending}
                  isPassword
                />
              </>
            )}
            {error && (
              <p className="mapl-field-error mb-3" role="alert">
                {error}
              </p>
            )}
            <BusyButton
              className="mapl-button login-submit"
              type="submit"
              busy={pending}
              disabled={dailyLimitReached}
            >
              {mode === "id"
                ? "아이디 찾기"
                : isReset
                  ? "비밀번호 변경"
                  : "이메일 보내기"}
            </BusyButton>
          </form>
        )}
        <Link
          className="mapl-button mapl-button-outline login-join"
          to="/login"
          replace
        >
          로그인으로 돌아가기
        </Link>
      </section>
    </main>
  );
}
