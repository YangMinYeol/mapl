import { useContext } from "react";
import { Link, useMatch } from "react-router-dom";
import { UserContext } from "../../context/UserContext";
import Logo from "../common/Logo";
import UserDropDown from "./UserDropDown";
import "./header.css";

export default function Header({ isLanding = false }) {
  const { user, logout } = useContext(UserContext);
  const isBoardPage = Boolean(useMatch("/board"));

  return (
    <header className="site-header" data-align-to-landing={isLanding || undefined}>
      <div className="site-header-inner">
        <Logo />
        <div className="flex min-w-0 items-center">
          {user ? (
            <UserDropDown user={user} handleLogout={logout} />
          ) : (
            <nav className="site-header-guest" aria-label="주 메뉴">
              {!isLanding && (
                <Link to={isBoardPage ? "/" : "/board"} className="site-header-link">
                  {isBoardPage ? "홈" : "게시판"}
                </Link>
              )}
              <Link to="/login" className="mapl-button mapl-button-inverse site-header-login">로그인</Link>
            </nav>
          )}
        </div>
      </div>
    </header>
  );
}
