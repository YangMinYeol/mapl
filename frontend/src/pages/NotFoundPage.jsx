import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useNavigate } from "react-router-dom";
import Logo from "../components/common/Logo";
import "./not-found.css";

export default function NotFoundPage() {
  const navigate = useNavigate();

  function goBack() {
    if (window.history.state?.idx > 0) {
      navigate(-1);
      return;
    }
    if (document.referrer) {
      const previous = new URL(document.referrer);
      if (
        previous.origin === window.location.origin &&
        previous.pathname !== window.location.pathname
      ) {
        navigate(previous.pathname + previous.search + previous.hash, {
          replace: true,
        });
        return;
      }
    }
    navigate("/", { replace: true });
  }

  return (
    <main className="not-found-page grid min-h-dvh place-items-center bg-mapl-canvas px-5 py-10 text-deep-green">
      <section className="w-full max-w-[650px] rounded-2xl border border-mapl-slate bg-mapl-surface px-7 py-8 sm:px-14 sm:py-11">
        <Logo />
        <div className="mt-8 border-t border-mapl-slate pt-7">
          <p className="mb-4 text-[clamp(3rem,12vw,6rem)] leading-none font-semibold tracking-[-0.07em] tabular-nums">
            404
          </p>
          <h1 className="text-xl font-semibold sm:text-2xl">
            페이지를 찾을 수 없어요
          </h1>
          <p className="mt-2 text-sm text-mapl-muted">
            주소를 다시 확인하거나 이전 화면으로 돌아가 주세요.
          </p>
          <button
            type="button"
            onClick={goBack}
            className="mapl-button mapl-button-outline not-found-back"
          >
            <span className="not-found-back-icon" aria-hidden="true">
              <FontAwesomeIcon icon={faArrowLeft} />
            </span>
            이전 페이지로
          </button>
        </div>
      </section>
    </main>
  );
}
