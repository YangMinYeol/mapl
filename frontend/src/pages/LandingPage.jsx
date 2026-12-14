import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import heroPhoto from "../assets/landing/window-reading.jpg";
import calendar from "../assets/landing/calendar-memo-preview.png";
import calendarMotion from "../assets/landing/calendar-preview.mp4";
import memo from "../assets/landing/memo.webp";
import memoMotion from "../assets/landing/memo-preview.mp4";
import ledger from "../assets/landing/ledger.webp";
import ledgerMotion from "../assets/landing/ledger-preview.mp4";
import "./landing.css";

const chapters = [
  {
    label: "달력",
    title: "한 달을 펼쳐,\n오늘을 골라요",
    description:
      "한 달 일정을 한눈에 보고,\n날짜를 선택해 그날의 메모와 가계부 내역을 확인해요",
    poster: calendar,
    motion: calendarMotion,
    videoWidth: 1698,
    videoLabel: "마플 월간 달력에서 메모 표시를 가계부 표시로 전환",
  },
  {
    label: "메모",
    title: "기록으로 남긴\n나의 기억",
    description: "오늘 할 일부터 올해 목표까지,\n기간별로 메모를 작성해요",
    poster: memo,
    motion: memoMotion,
    videoWidth: 954,
    videoLabel:
      "기록이 담긴 메모 화면의 Day, Week, Month, Year, Bucket List 탭 전환",
  },
  {
    label: "가계부",
    title: "하루의 거래가 모여\n한 달의 가계부가 돼요",
    description:
      "거래 내역을 기록하고,\n카테고리별 금액과 비중을 차트로 확인해요",
    poster: ledger,
    motion: ledgerMotion,
    videoWidth: 954,
    videoLabel:
      "가계부 거래 목록을 스크롤한 뒤 하단 차트를 지출에서 수입으로 바꾸고 다시 지출을 선택",
  },
];

const boardTopics = [
  ["공지사항", "마플의 새 소식과 이용 안내"],
  ["자유게시판", "일상 속 자유로운 이야기"],
  ["오류 보고", "발견한 문제 제보와 처리 상태"],
];

const previewVisibilityThreshold = 0.4;
const previewRevealDuration = 740;

function ScreenPreview({ motion, poster, videoWidth, videoLabel }) {
  const preview = useRef(null);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const video = preview.current;
    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    let visible = false;
    let startTimer;

    function updatePlayback() {
      window.clearTimeout(startTimer);
      if (motionPreference.matches) {
        video.pause();
        if (video.hasAttribute("src")) {
          video.removeAttribute("src");
          video.load();
        }
        return;
      }
      if (!visible || document.hidden) {
        video.pause();
        return;
      }
      // 처음 보이는 영상은 미리보기의 이동이 끝난 뒤 재생한다.
      const delay = video.hasAttribute("src")
        ? 160
        : previewRevealDuration + 100;
      startTimer = window.setTimeout(() => {
        if (!video.hasAttribute("src")) video.src = motion;
        video.play().catch(() => {});
      }, delay);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible =
          entry.isIntersecting &&
          entry.intersectionRatio >= previewVisibilityThreshold;
        updatePlayback();
      },
      { threshold: previewVisibilityThreshold },
    );
    observer.observe(video);
    motionPreference.addEventListener("change", updatePlayback);
    document.addEventListener("visibilitychange", updatePlayback);
    return () => {
      observer.disconnect();
      window.clearTimeout(startTimer);
      motionPreference.removeEventListener("change", updatePlayback);
      document.removeEventListener("visibilitychange", updatePlayback);
      video.pause();
    };
  }, [motion]);

  return (
    <figure className="landing-screen">
      <video
        ref={preview}
        poster={poster}
        width={videoWidth}
        height={1582}
        preload="none"
        muted
        playsInline
        loop
        aria-label={videoLabel}
      />
    </figure>
  );
}

function PlannerStory() {
  return (
    <section
      id="landing-features"
      className="landing-story landing-section"
      aria-labelledby="landing-story-heading"
    >
      <div className="landing-wrap">
        <h2 id="landing-story-heading" data-landing-motion="copy">
          다가올 날에는 계획을, 지나간 날에는 기록을
        </h2>
        {chapters.map((chapter) => (
          <article key={chapter.label} className="landing-story-step">
            <div className="landing-story-copy" data-landing-motion="copy">
              <p className="landing-story-label">{chapter.label}</p>
              <h3>{chapter.title}</h3>
              <p className="landing-story-description">{chapter.description}</p>
            </div>
            <div
              className="landing-preview"
              data-landing-motion="preview"
              style={{
                "--landing-preview-duration": `${previewRevealDuration}ms`,
              }}
            >
              <ScreenPreview
                motion={chapter.motion}
                poster={chapter.poster}
                videoWidth={chapter.videoWidth}
                videoLabel={chapter.videoLabel}
              />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function LandingPage() {
  const main = useRef(null);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const page = main.current;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.dataset.motionVisible = "";
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -5% 0px", threshold: 0.12 },
    );
    page.dataset.motionReady = "";
    page
      .querySelectorAll("[data-landing-motion]")
      .forEach((element) => observer.observe(element));
    return () => {
      observer.disconnect();
      delete page.dataset.motionReady;
    };
  }, []);

  return (
    <div className="mapl-landing">
      <main ref={main}>
        <section className="landing-hero landing-section">
          <div className="landing-wrap landing-hero-grid">
            <div>
              <h1 lang="en">
                <span>Your day,</span> <em>in one place.</em>
              </h1>
              <p>당신의 하루를 한곳에.</p>
              <div className="landing-actions">
                <Link
                  className="mapl-button mapl-button-inverse landing-button"
                  to="/login"
                >
                  마플 시작하기
                </Link>
              </div>
            </div>
            <figure className="landing-hero-photo">
              <img
                className="landing-hero-image"
                src={heroPhoto}
                width={2200}
                height={3300}
                fetchPriority="high"
                alt="햇살이 드는 창가에서 책을 읽는 사람"
              />
            </figure>
          </div>
        </section>
        <div className="landing-index">
          <div className="landing-wrap">
            <p lang="en" data-landing-motion="ribbon">
              Write the day. Read the month.
            </p>
          </div>
        </div>
        <PlannerStory />
        <section
          className="landing-board landing-section"
          aria-labelledby="landing-board-heading"
        >
          <div className="landing-wrap">
            <div data-landing-motion="copy">
              <h2 id="landing-board-heading">기록 너머의 이야기.</h2>
              <p>
                마플을 쓰다가 나누고 싶은 이야기가 생기면 게시판에 들러보세요.
              </p>
              <Link
                className="landing-button landing-button-subtle"
                to="/board?from=demo"
              >
                게시판 둘러보기
              </Link>
            </div>
            <dl data-landing-motion="stagger">
              {boardTopics.map(([title, description]) => (
                <div key={title}>
                  <dt>{title}</dt>
                  <dd>{description}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
        <section
          className="landing-close landing-section"
          aria-labelledby="landing-close-heading"
        >
          <div className="landing-wrap" data-landing-motion="stagger">
            <h2 id="landing-close-heading">
              오늘의 계획과 기록을 마플에 모아보세요
            </h2>
            <Link
              className="mapl-button mapl-button-inverse landing-button"
              to="/demo"
            >
              마플 체험하기
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
