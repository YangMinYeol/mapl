import { useContext, useEffect, useRef, useState } from "react";
import BusyButton from "../common/BusyButton";
import { LoadError } from "../common/LoadFeedback";
import { useDelayedBusy } from "../../hooks/useDelayedBusy";
import { getNickname, updateNickname } from "../../api/user";
import { UserContext } from "../../context/UserContext";
import {
  NICKNAME_ERROR,
  NICKNAME_MAX_LENGTH,
  NICKNAME_REGEX,
} from "../../util/userUtil";

export default function NicknameField({ verification, onRecheck }) {
  const { user, setUser } = useContext(UserContext);
  const [savedNickname, setSavedNickname] = useState(user.nickname ?? null);
  const [nickname, setNickname] = useState(user.nickname ?? "");
  const [lookupAttempt, setLookupAttempt] = useState(0);
  const [lookupError, setLookupError] = useState(false);
  const [reading, setReading] = useState(true);
  const edited = useRef(false);
  const showPlaceholder = useDelayedBusy(reading && savedNickname === null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  const saving = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    getNickname(controller.signal)
      .then(({ nickname: current }) => {
        if (controller.signal.aborted) return;
        setSavedNickname(current);
        if (!edited.current) setNickname(current ?? "");
      })
      .catch((failure) => {
        if (!controller.signal.aborted && failure?.name !== "LoginExpiredError")
          setLookupError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setReading(false);
      });
    return () => controller.abort();
  }, [user.id, lookupAttempt]);

  async function save() {
    if (saving.current || reading) return;
    if (!NICKNAME_REGEX.test(nickname.trim())) {
      setError(NICKNAME_ERROR);
      return;
    }
    saving.current = true;
    setPending(true);
    try {
      const result = await updateNickname(nickname, verification);
      setUser((current) =>
        current?.id === user.id
          ? { ...current, nickname: result.nickname }
          : current,
      );
      setSavedNickname(result.nickname);
      setNickname(result.nickname);
      setError("");
      setSaved(true);
    } catch (failure) {
      if (failure.type === "PROFILE_VERIFICATION_REQUIRED") {
        onRecheck?.();
        return;
      }
      setError(failure.message);
    } finally {
      setPending(false);
      saving.current = false;
    }
  }

  return (
    <div className="profile-field">
      <label htmlFor="profile-nickname">닉네임</label>
      {showPlaceholder && (
        <span
          className="mapl-placeholder mb-2"
          role="status"
          aria-label="닉네임 불러오는 중"
        />
      )}
      {lookupError && (
        <LoadError
          message="닉네임을 불러오지 못했어요."
          onRetry={() => {
            setLookupError(false);
            setReading(true);
            setLookupAttempt((attempt) => attempt + 1);
          }}
        />
      )}
      <div className="profile-address">
        <input
          id="profile-nickname"
          className="mapl-input"
          value={nickname}
          maxLength={NICKNAME_MAX_LENGTH}
          readOnly={pending || (reading && savedNickname === null)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "profile-nickname-error" : undefined}
          onChange={(event) => {
            edited.current = true;
            setNickname(event.target.value);
            setError("");
            setSaved(false);
          }}
        />
        <BusyButton
          className="mapl-button mapl-button-outline"
          onClick={save}
          busy={pending}
          disabled={
            reading || !nickname.trim() || nickname.trim() === savedNickname
          }
        >
          닉네임 저장
        </BusyButton>
      </div>
      {error && (
        <p
          id="profile-nickname-error"
          className="mapl-field-error"
          role="alert"
        >
          {error}
        </p>
      )}
      {saved && <p role="status">닉네임을 저장했어요.</p>}
    </div>
  );
}
