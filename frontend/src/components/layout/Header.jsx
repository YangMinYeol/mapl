import { useContext } from "react";
import { Link, NavLink, useLocation, useMatch } from "react-router-dom";
import { UserContext } from "../../context/UserContext";
import { useModal } from "../../context/ModalContext";
import { discardPlannerDemo } from "../../demo/plannerDemo";
import {
  getActiveDemoProfile,
  publicDemoProfiles,
  setActiveDemoProfile,
} from "../../demo/publicDemoProfiles";
import Logo from "../common/Logo";
import UserDropDown from "./UserDropDown";
import { authReturnState } from "../../util/authDestination";
import "./header.css";

export default function Header({
  isLanding = false,
  isDemo = false,
  onDemoReset,
}) {
  const { user, logout } = useContext(UserContext);
  const { openConfirm } = useModal();
  const isBoardPage = Boolean(useMatch("/board"));
  const location = useLocation();
  const publicProfile = isDemo && !user ? getActiveDemoProfile() : null;

  return (
    <header
      className="site-header"
      data-align-to-landing={isLanding || undefined}
      data-demo={isDemo || undefined}
    >
      <div className="site-header-inner">
        <Logo />
        {isDemo && (
          <div className="site-demo-status">
            <strong>{publicProfile ? "공개 시연 계정" : "체험 모드"}</strong>
            <span>
              {publicProfile
                ? "변경 내용은 이 브라우저에만 저장돼요."
                : user
                  ? "내 달력 버튼을 누르면 체험 기록이 삭제돼요."
                  : "로그인하면 체험 기록이 삭제돼요."}
            </span>
            <button
              type="button"
              className="site-demo-reset"
              onClick={() =>
                openConfirm(
                  "체험 기록을 초기화할까요?",
                  "작성한 체험 기록을 지우고 예시 데이터를 다시 불러와요.",
                  onDemoReset ?? (() => discardPlannerDemo(publicProfile)),
                )
              }
            >
              초기화
            </button>
          </div>
        )}
        <div className="flex min-w-0 items-center">
          {publicProfile ? (
            <UserDropDown
              user={publicDemoProfiles[publicProfile]}
              isDemo
              handleLogout={() => setActiveDemoProfile(null)}
            />
          ) : isDemo ? (
            <nav
              className="site-header-guest site-header-demo"
              aria-label="체험 메뉴"
            >
              <NavLink to="/demo" end className="site-header-link">
                달력
              </NavLink>
              <NavLink to="/demo/categories" className="site-header-link">
                카테고리
              </NavLink>
              <NavLink to="/board?from=demo" className="site-header-link">
                게시판
              </NavLink>
              <Link
                to={user ? "/" : "/login"}
                onClick={user ? () => discardPlannerDemo() : undefined}
                className="site-header-link"
              >
                {user ? "내 달력" : "로그인"}
              </Link>
            </nav>
          ) : user ? (
            <UserDropDown user={user} handleLogout={logout} />
          ) : (
            <nav className="site-header-guest" aria-label="주 메뉴">
              {isLanding && (
                <Link
                  to="/demo"
                  className="mapl-button mapl-button-inverse site-header-login"
                >
                  마플 체험하기
                </Link>
              )}
              {!isLanding && (
                <Link
                  to={isBoardPage ? "/" : "/board"}
                  className="site-header-link"
                >
                  {isBoardPage ? "홈" : "게시판"}
                </Link>
              )}
              <Link
                to="/login"
                replace={Boolean(
                  isBoardPage && location.state?.boardDetail?.openedFromList,
                )}
                state={isBoardPage ? authReturnState(location) : undefined}
                className="mapl-button mapl-button-inverse site-header-login"
              >
                로그인
              </Link>
            </nav>
          )}
        </div>
      </div>
    </header>
  );
}
