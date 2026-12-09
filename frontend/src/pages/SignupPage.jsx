import { useEffect, useReducer, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { authReturnState } from "../util/authDestination";
import { checkDuplicate, getSignupOptions } from "../api/user";
import FloatingLabelInput from "../components/common/FloatingLabelInput";
import Logo from "../components/common/Logo";
import BusyButton from "../components/common/BusyButton";
import { useDelayedBusy } from "../hooks/useDelayedBusy";
import { LoadError } from "../components/common/LoadFeedback";
import { useModal } from "../context/ModalContext";
import {
  EMAIL_REGEX,
  NICKNAME_ERROR,
  NICKNAME_REGEX,
  PASSWORD_REGEX,
  USERID_REGEX,
} from "../util/userUtil";

const API_URL = import.meta.env.VITE_API_URL;

const fieldLabels = {
  nickname: { label: "닉네임", autoComplete: "nickname" },
  userId: { label: "아이디", autoComplete: "username" },
  password: {
    label: "비밀번호",
    autoComplete: "new-password",
    type: "password",
  },
  passwordConfirm: {
    label: "비밀번호 확인",
    autoComplete: "new-password",
    type: "password",
  },
  email: { label: "이메일", autoComplete: "email" },
};

const initialState = Object.keys(fieldLabels).reduce(
  (acc, key) => ({ ...acc, [key]: "" }),
  { errors: {} },
);

const errorMessages = {
  nickname: NICKNAME_ERROR,
  userId: "영문자로 시작하는 영문·숫자 8~16자를 입력해 주세요.",
  password: "영문, 숫자, 특수문자를 포함해 8~15자로 입력해 주세요.",
  passwordConfirm: "비밀번호가 일치하지 않아요.",
  email: "name@example.com 형식으로 입력해 주세요.",
};

const requiredMessages = {
  nickname: "닉네임을 입력해 주세요.",
  userId: "아이디를 입력해 주세요.",
  password: "비밀번호를 입력해 주세요.",
  passwordConfirm: "비밀번호를 한 번 더 입력해 주세요.",
  email: "이메일을 입력해 주세요.",
};

const formats = {
  nickname: NICKNAME_REGEX,
  userId: USERID_REGEX,
  password: PASSWORD_REGEX,
  email: EMAIL_REGEX,
};

function getFieldError(field, state, checkRequired = false) {
  const value = field === "nickname" ? state[field].trim() : state[field];
  if (!value.trim())
    return checkRequired ? (requiredMessages[field] ?? "") : "";
  if (field === "passwordConfirm")
    return value === state.password ? "" : errorMessages[field];
  return formats[field] && !formats[field].test(value)
    ? errorMessages[field]
    : "";
}

function reducer(state, action) {
  switch (action.type) {
    case "SET_VALUE":
      return {
        ...state,
        [action.field]: action.value,
        errors: {
          ...state.errors,
          [action.field]: "",
          ...(action.field === "password" ? { passwordConfirm: "" } : {}),
        },
      };
    case "SET_ERROR":
      return {
        ...state,
        errors: { ...state.errors, [action.field]: action.error },
      };
    case "SET_ERRORS":
      return { ...state, errors: action.errors };
    default:
      return state;
  }
}

export default function SignupPage() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [nicknameRequired, setNicknameRequired] = useState(null);
  const [optionsError, setOptionsError] = useState(false);
  const [optionsAttempt, setOptionsAttempt] = useState(0);
  const showOptionsLoading = useDelayedBusy(
    nicknameRequired === null && !optionsError,
  );
  const submitting = useRef(null);
  const { openModal } = useModal();
  const inputRefs = useRef({});
  const navigate = useNavigate();
  const location = useLocation();
  const loginState = authReturnState(location.state?.returnTo);
  useEffect(() => () => submitting.current?.abort(), []);
  useEffect(() => {
    const controller = new AbortController();
    getSignupOptions(controller.signal)
      .then((options) => setNicknameRequired(options.nicknameRequired === true))
      .catch(() => {
        if (!controller.signal.aborted) setOptionsError(true);
      });
    return () => controller.abort();
  }, [optionsAttempt]);
  function handleChange({ target: { id, value } }) {
    dispatch({ type: "SET_VALUE", field: id, value });
    setFormError("");
  }

  function handleBlur({ target: { id } }) {
    const error = getFieldError(id, state);
    if (error && !state.errors[id]) {
      dispatch({ type: "SET_ERROR", field: id, error });
    }
  }

  function showFieldErrors(errors) {
    dispatch({ type: "SET_ERRORS", errors });
    const firstError = Object.keys(fieldLabels).find((field) => errors[field]);
    inputRefs.current[firstError]?.focus();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting.current) return;
    if (nicknameRequired === null) return;
    setFormError("");

    const errors = Object.fromEntries(
      Object.keys(fieldLabels)
        .filter((field) => field !== "nickname" || nicknameRequired)
        .map((field) => [field, getFieldError(field, state, true)]),
    );
    if (Object.values(errors).some(Boolean)) {
      showFieldErrors(errors);
      return;
    }

    dispatch({ type: "SET_ERRORS", errors: {} });
    const controller = new AbortController();
    submitting.current = controller;
    setIsSubmitting(true);
    let completed = false;
    try {
      const [idCheck, emailCheck] = await Promise.all([
        checkDuplicate("userId", state.userId),
        checkDuplicate("email", state.email),
      ]);
      if (controller.signal.aborted) return;
      const duplicateErrors = {};
      if (idCheck.isDuplicate)
        duplicateErrors.userId = "이미 사용 중인 아이디예요.";
      if (emailCheck.isDuplicate)
        duplicateErrors.email = "이미 사용 중인 이메일이에요.";
      if (Object.keys(duplicateErrors).length) {
        showFieldErrors(duplicateErrors);
        return;
      }
      if (idCheck.error || emailCheck.error) {
        setFormError("중복 확인을 완료하지 못했어요. 다시 시도해 주세요.");
        return;
      }

      const response = await fetch(`${API_URL}/api/user/signup`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: state.userId,
          nickname: nicknameRequired ? state.nickname.trim() : undefined,
          password: state.password,
          email: state.email,
        }),
      });
      if (controller.signal.aborted) return;
      if (response.status === 400 || response.status === 409) {
        const data = await response.json();
        if (!Object.hasOwn(fieldLabels, data.field))
          throw new Error("Signup failed");
        if (data.field === "nickname") setNicknameRequired(true);
        showFieldErrors({ [data.field]: data.message });
        return;
      }
      if (!response.ok) throw new Error("Signup failed");
      completed = true;
      openModal("회원가입이 완료되었습니다!", () =>
        navigate("/login", { replace: true, state: loginState }),
      );
    } catch {
      if (!controller.signal.aborted)
        setFormError("회원가입을 완료하지 못했어요. 다시 시도해 주세요.");
    } finally {
      if (!completed) {
        submitting.current = null;
        if (!controller.signal.aborted) setIsSubmitting(false);
      }
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-deep-green px-4 py-6">
      <div className="flex justify-center mb-6">
        <Logo withSubtitle />
      </div>
      <form
        className="w-full max-w-[466px] rounded-lg border border-mapl-slate bg-mapl-surface p-5 sm:p-10"
        aria-label="회원가입"
        onSubmit={handleSubmit}
      >
        {showOptionsLoading && (
          <span
            className="mapl-placeholder mb-3 !h-12"
            role="status"
            aria-label="닉네임 설정 확인 중"
          />
        )}
        {optionsError && (
          <LoadError
            message="회원가입 설정을 불러오지 못했어요."
            onRetry={() => {
              setOptionsError(false);
              setOptionsAttempt((count) => count + 1);
            }}
          />
        )}
        {Object.entries(fieldLabels)
          .filter(([key]) => key !== "nickname" || nicknameRequired)
          .map(([key, { label, autoComplete, type = "text" }]) => (
            <FloatingLabelInput
              key={key}
              id={key}
              type={type}
              autoComplete={autoComplete}
              text={label}
              required
              width="w-full"
              value={state[key]}
              onChange={handleChange}
              onBlur={handleBlur}
              readOnly={isSubmitting}
              error={state.errors[key]}
              ref={(el) => (inputRefs.current[key] = el)}
              isPassword={type === "password"}
            />
          ))}
        {formError && (
          <p role="alert" className="mapl-field-error mb-3">
            {formError}
          </p>
        )}
        <BusyButton
          className="mapl-button flex h-12 mb-2 w-full items-center justify-center"
          type="submit"
          busy={isSubmitting}
          disabled={nicknameRequired === null}
        >
          회원가입
        </BusyButton>
        <Link
          to="/login"
          state={loginState}
          replace
          className="mapl-button mapl-button-outline flex h-12 w-full items-center justify-center"
        >
          로그인으로 돌아가기
        </Link>
      </form>
    </div>
  );
}
