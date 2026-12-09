import { useContext, useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { waitForLogout } from "../api/auth";
import { startSocialLogin } from "../api/socialAuth";
import BusyButton from "../components/common/BusyButton";
import FloatingLabelInput from "../components/common/FloatingLabelInput";
import Logo from "../components/common/Logo";
import { discardPlannerDemo } from "../demo/plannerDemo";
import {
  publicDemoProfiles,
  setActiveDemoProfile,
} from "../demo/publicDemoProfiles";
import { getAuthDestination } from "../util/authDestination";
import { useModal } from "../context/ModalContext";
import { UserContext } from "../context/UserContext";
import { useErrorHandler } from "../hooks/useErrorHandler";
import "./login.css";

const API_URL = import.meta.env.VITE_API_URL;
const monthFormatter = new Intl.DateTimeFormat("en", {
  month: "long",
  year: "numeric",
});

function MonthlyIndex() {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const offset = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();

  return (
    <div className="login-index" aria-hidden="true">
      <div className="login-index-month">{monthFormatter.format(today)}</div>
      <div className="login-index-days">
        {Array.from("일월화수목금토", (day) => (
          <span key={day}>{day}</span>
        ))}
        {Array.from({ length: offset }, (_, index) => (
          <span key={`blank-${index}`} />
        ))}
        {Array.from({ length: days }, (_, index) => {
          const day = index + 1;
          return (
            <span
              key={day}
              className={
                day === today.getDate() ? "login-index-today" : undefined
              }
            >
              {day}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export default function LoginPage() {
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [socialProvider, setSocialProvider] = useState(null);
  const isStartingSocial = Boolean(socialProvider);
  const request = useRef(null);
  const startingSocial = useRef(false);
  const { openModal } = useModal();
  const navigate = useNavigate();
  const location = useLocation();
  const shownNotice = useRef(null);
  const { user, setUser } = useContext(UserContext);
  const handleError = useErrorHandler();
  const { state: returnState, ...destination } = getAuthDestination(
    location.state?.returnTo,
  );
  const isSignedIn = Boolean(user && localStorage.getItem("accessToken"));
  useEffect(() => {
    const notice =
      location.state?.socialNotice ?? location.state?.recoveryNotice;
    if (isSignedIn || !notice || shownNotice.current === location.key) return;
    shownNotice.current = location.key;
    openModal(notice);
  }, [isSignedIn, location.key, location.state, openModal]);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    const resetOnReturn = ({ persisted }) => {
      if (!persisted) return;
      startingSocial.current = false;
      setSocialProvider(null);
    };
    window.addEventListener("pageshow", resetOnReturn);
    return () => window.removeEventListener("pageshow", resetOnReturn);
  }, []);

  if (isSignedIn) {
    return <Navigate to={destination} state={returnState} replace />;
  }

  async function handleSocialLogin(provider) {
    if (startingSocial.current || request.current) return;
    startingSocial.current = true;
    setSocialProvider(provider);
    try {
      await startSocialLogin(provider, { ...destination, state: returnState });
    } catch {
      startingSocial.current = false;
      setSocialProvider(null);
      openModal("소셜 로그인에 문제가 발생했어요.");
    }
  }

  async function handleLogin() {
    if (request.current || startingSocial.current) return;
    if (!userId || !password) {
      openModal("아이디와 비밀번호를 입력해 주세요.");
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    setIsSubmitting(true);
    try {
      await waitForLogout();
      controller.signal.throwIfAborted();
      const response = await fetch(`${API_URL}/api/user/login`, {
        method: "POST",
        credentials: "include",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ userId, password }),
      });

      const data = await response.json();
      controller.signal.throwIfAborted();
      if (!response.ok) {
        throw new Error(data.message);
      }
      if (Object.hasOwn(publicDemoProfiles, data.demoProfile)) {
        // 공개 시연에는 일반 회원 세션을 저장하지 않는다.
        localStorage.removeItem("accessToken");
        localStorage.removeItem("user");
        setUser(null);
        setActiveDemoProfile(data.demoProfile);
        navigate("/demo", { replace: true });
        return;
      }
      setActiveDemoProfile(null);
      discardPlannerDemo();
      setUser(data.user);
      localStorage.setItem("accessToken", data.accessToken);
      localStorage.setItem("user", JSON.stringify(data.user));

      navigate(destination, { replace: true, state: returnState });
    } catch (error) {
      handleError(error);
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setIsSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-book">
        <Logo withSubtitle />
        <MonthlyIndex />
      </div>
      <section className="login-sheet" aria-labelledby="login-title">
        <h1 id="login-title">로그인</h1>
        <form
          aria-busy={isSubmitting}
          onSubmit={(event) => {
            event.preventDefault();
            handleLogin();
          }}
        >
          <FloatingLabelInput
            id="userId"
            type="text"
            text="아이디"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            width="w-full"
          />
          <FloatingLabelInput
            id="password"
            type="password"
            text="비밀번호"
            value={password}
            isPassword={true}
            onChange={(e) => setPassword(e.target.value)}
            width="w-full"
          />
          <div className="login-recovery" role="group" aria-label="계정 찾기">
            <Link to="/account-recovery/id">아이디 찾기</Link>
            <span aria-hidden="true">|</span>
            <Link to="/account-recovery/password">비밀번호 찾기</Link>
          </div>
          <BusyButton
            className="mapl-button login-submit"
            type="submit"
            busy={isSubmitting}
            disabled={isStartingSocial}
          >
            로그인
          </BusyButton>
          {isSubmitting || isStartingSocial ? (
            <button
              className="mapl-button mapl-button-outline login-join"
              type="button"
              disabled
            >
              회원가입
            </button>
          ) : (
            <Link
              className="mapl-button mapl-button-outline login-join"
              to="/signup"
              replace
              state={{ returnTo: { ...destination, state: returnState } }}
            >
              회원가입
            </Link>
          )}
        </form>
        <div className="login-social" role="group" aria-label="소셜 로그인">
          <BusyButton
            className="login-kakao"
            busy={socialProvider === "kakao"}
            disabled={isSubmitting || isStartingSocial}
            onClick={() => handleSocialLogin("kakao")}
          >
            <span className="login-kakao-icon" aria-hidden="true" />
            카카오 로그인
          </BusyButton>
          <BusyButton
            className="login-google"
            busy={socialProvider === "google"}
            disabled={isSubmitting || isStartingSocial}
            onClick={() => handleSocialLogin("google")}
          >
            <img
              src="https://www.gstatic.com/images/branding/product/1x/gsa_48dp.png"
              width="18"
              height="18"
              alt=""
            />
            Google로 계속하기
          </BusyButton>
        </div>
        {import.meta.env.VITE_PUBLIC_DEMO_ACCOUNTS === "true" && (
          <details className="login-demo-accounts">
            <summary>공개 시연 계정</summary>
            <p>
              아이디와 비밀번호는 같아요. 계정을 선택하면 로그인 칸을 채워요.
            </p>
            {Object.entries(publicDemoProfiles).map(([id, { nickname }]) => (
              <button
                key={id}
                type="button"
                className="mapl-button mapl-button-outline"
                disabled={isSubmitting || isStartingSocial}
                onClick={() => {
                  setUserId(id);
                  setPassword(id);
                }}
              >
                {nickname} <code>{id}</code>
              </button>
            ))}
          </details>
        )}
      </section>
    </main>
  );
}
