import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  clearSocialFlow,
  exchangeSocialLogin,
  getSocialFlow,
} from "../api/socialAuth";
import BusyButton from "../components/common/BusyButton";
import Loading from "../components/common/Loading";
import { useDelayedBusy } from "../hooks/useDelayedBusy";
import Logo from "../components/common/Logo";
import FloatingLabelInput from "../components/common/FloatingLabelInput";
import { UserContext } from "../context/UserContext";
import { discardPlannerDemo } from "../demo/plannerDemo";
import { setActiveDemoProfile } from "../demo/publicDemoProfiles";
import { authReturnState, getAuthDestination } from "../util/authDestination";
import { NICKNAME_MAX_LENGTH } from "../util/userUtil";
import "./login.css";

const callbackMessages = {
  cancelled: "소셜 로그인을 취소했어요.",
  "not-configured":
    "소셜 로그인 연결이 아직 준비되지 않았어요. 아이디로 로그인해 주세요.",
  unavailable: "소셜 로그인에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.",
};

function getNicknameError(nickname) {
  if (!nickname) return "닉네임을 입력해 주세요.";
  if (/[^가-힣a-zA-Z0-9]/.test(nickname))
    return "닉네임에는 한글, 영문, 숫자만 사용할 수 있어요.";
  if (nickname.length < 2 || nickname.length > NICKNAME_MAX_LENGTH)
    return "닉네임은 2~12자로 입력해 주세요.";
  return "";
}

export default function SocialLoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, setUser } = useContext(UserContext);
  const isSignedIn = Boolean(user && localStorage.getItem("accessToken"));
  const [flow] = useState(getSocialFlow);
  const [callback] = useState(
    () => new URLSearchParams(location.hash.slice(1)),
  );
  const ticket = callback.get("ticket");
  const [nickname, setNickname] = useState("");
  const nicknameLength = [...nickname.trim()].length;
  const [needsNickname, setNeedsNickname] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(
    () =>
      callbackMessages[callback.get("error")] ||
      (!ticket || !flow.verifier
        ? "소셜 로그인 요청을 다시 시작해 주세요."
        : ""),
  );
  const request = useRef(null);
  const waiting = useDelayedBusy(!isSignedIn && !needsNickname && !error);

  const finish = useCallback(
    async (nicknameValue) => {
      if (request.current) return;
      const controller = new AbortController();
      request.current = controller;
      setPending(true);
      setError("");
      try {
        const result = await exchangeSocialLogin({
          ticket,
          verifier: flow.verifier,
          nickname: nicknameValue,
          signal: controller.signal,
        });
        controller.signal.throwIfAborted();
        if (result.needsNickname) {
          setNeedsNickname(true);
          return;
        }
        discardPlannerDemo();
        setActiveDemoProfile(null);
        localStorage.setItem("accessToken", result.accessToken);
        localStorage.setItem("user", JSON.stringify(result.user));
        clearSocialFlow();
        const { state, ...destination } = getAuthDestination(flow.returnTo);
        setUser(result.user);
        navigate(destination, { replace: true, state });
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure.message);
      } finally {
        request.current = null;
        if (!controller.signal.aborted) setPending(false);
      }
    },
    [flow, navigate, setUser, ticket],
  );

  useEffect(() => {
    if (isSignedIn || !ticket || !flow.verifier) return;
    const timer = window.setTimeout(() => finish(), 0);
    return () => {
      window.clearTimeout(timer);
      request.current?.abort();
    };
  }, [finish, isSignedIn, ticket, flow]);

  if (isSignedIn) {
    const { state, ...destination } = getAuthDestination(flow.returnTo);
    return <Navigate to={destination} replace state={state} />;
  }

  if (error && !needsNickname) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ ...authReturnState(flow.returnTo), socialNotice: error }}
      />
    );
  }

  if (!needsNickname)
    return (
      <main
        className="login-page login-page-single auth-route-wait"
        aria-busy="true"
      >
        {waiting && (
          <Loading
            placement="inline"
            label="소셜 로그인 확인 중"
            showLabel={false}
          />
        )}
      </main>
    );

  return (
    <main className="login-page login-page-single">
      <section
        className="login-sheet social-login-sheet"
        aria-labelledby="social-login-title"
      >
        <Logo />
        <h1 id="social-login-title">닉네임 정하기</h1>
        {needsNickname && (
          <form
            aria-busy={pending}
            onSubmit={(event) => {
              event.preventDefault();
              const nicknameError = getNicknameError(nickname.trim());
              if (nicknameError) {
                setError(nicknameError);
                return;
              }
              finish(nickname.trim());
            }}
          >
            <p className="social-login-hint">
              한글·영문·숫자로 2~12자를 입력해 주세요.{" "}
              <span>
                {nicknameLength}/{NICKNAME_MAX_LENGTH}자
              </span>
            </p>
            <FloatingLabelInput
              id="social-nickname"
              type="text"
              text="닉네임"
              width="w-full"
              value={nickname}
              autoComplete="nickname"
              required
              error={error}
              onChange={(event) => {
                const next = event.target.value;
                setNickname(next);
                setError(next.trim() ? getNicknameError(next.trim()) : "");
              }}
              readOnly={pending}
            />
            <BusyButton
              className="mapl-button login-submit"
              type="submit"
              busy={pending}
            >
              가입하기
            </BusyButton>
          </form>
        )}
        <Link
          to="/login"
          state={authReturnState(flow.returnTo)}
          replace
          className="mapl-button mapl-button-outline login-join"
        >
          로그인으로 돌아가기
        </Link>
      </section>
    </main>
  );
}
