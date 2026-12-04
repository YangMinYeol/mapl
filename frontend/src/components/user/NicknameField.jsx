import { useContext, useEffect, useRef, useState } from "react";
import { getNickname, updateNickname } from "../../api/user";
import { UserContext } from "../../context/UserContext";
import { NICKNAME_ERROR, NICKNAME_MAX_LENGTH, NICKNAME_REGEX } from "../../util/userUtil";

export default function NicknameField() {
  const { user, setUser } = useContext(UserContext);
  const [savedNickname, setSavedNickname] = useState(null);
  const [nickname, setNickname] = useState("");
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
        setNickname(current ?? "");
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(failure.message);
      });
    return () => controller.abort();
  }, [user.id]);

  async function save() {
    if (saving.current) return;
    if (!NICKNAME_REGEX.test(nickname.trim())) {
      setError(NICKNAME_ERROR);
      return;
    }
    saving.current = true;
    setPending(true);
    try {
      const result = await updateNickname(nickname);
      setUser((current) => current?.id === user.id ? { ...current, nickname: result.nickname } : current);
      setSavedNickname(result.nickname);
      setNickname(result.nickname);
      setError("");
      setSaved(true);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setPending(false);
      saving.current = false;
    }
  }

  if (savedNickname === null) return error ? <p className="mapl-field-error" role="alert">{error}</p> : null;

  return (
    <div className="profile-field">
      <label htmlFor="profile-nickname">닉네임</label>
      <div className="profile-address">
        <input id="profile-nickname" className="mapl-input" value={nickname} maxLength={NICKNAME_MAX_LENGTH}
          readOnly={pending} aria-invalid={Boolean(error)}
          aria-describedby={error ? "profile-nickname-error" : undefined}
          onChange={(event) => { setNickname(event.target.value); setError(""); setSaved(false); }} />
        <button type="button" className="mapl-button mapl-button-outline" onClick={save}
          disabled={pending || !nickname.trim() || nickname.trim() === savedNickname}>닉네임 저장</button>
      </div>
      {error && <p id="profile-nickname-error" className="mapl-field-error" role="alert">{error}</p>}
      {saved && <p role="status">닉네임을 저장했어요.</p>}
    </div>
  );
}
