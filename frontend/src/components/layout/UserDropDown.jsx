import { faCaretDown } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { startTransition, useEffect, useId, useRef, useState } from "react";
import { Link, useLocation, useMatch, useNavigate } from "react-router-dom";
import {
  authReturnState,
  isProtectedSessionLocation,
} from "../../util/authDestination";
import AdminBadge from "../common/AdminBadge";

export default function UserDropDown({ user, handleLogout, isDemo = false }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const container = useRef(null);
  const trigger = useRef(null);
  const isBoardPage = Boolean(useMatch("/board"));
  const onMemberPage = useMatch("/user/*");
  const onDemoCategory = useMatch("/demo/categories");
  const navigate = useNavigate();
  const location = useLocation();
  const logoutTo = isDemo
    ? "/"
    : isProtectedSessionLocation(location)
      ? "/login"
      : null;

  useEffect(() => {
    if (!open) return;
    function closeOutside(event) {
      if (!container.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [open]);

  const menuItems = [
    ...(!isDemo ? [{ label: "회원정보", to: "/user/profile" }] : []),
    {
      label: "가계부 카테고리",
      to: isDemo ? "/demo/categories" : "/user/accountbook/category",
    },
    { label: "로그아웃", to: logoutTo ?? location, onClick: handleLogout },
  ];

  return (
    <nav
      aria-label="주 메뉴"
      className="flex min-w-0 items-center gap-2 whitespace-nowrap"
    >
      <div
        ref={container}
        className="relative min-w-0"
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            setOpen(false);
            trigger.current?.focus();
          }
        }}
      >
        <button
          ref={trigger}
          type="button"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          onClick={() => setOpen((previous) => !previous)}
          className="mapl-user-menu-trigger flex max-w-full cursor-pointer items-center gap-1 rounded-md px-2 py-1 hover:bg-mapl-on-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mapl-on-ink"
        >
          <span className="inline-flex min-w-0 items-center">
            {user.role === "admin" && <AdminBadge />}
            <span className="truncate">{user.nickname ?? "마플 회원"} 님</span>
          </span>
          <FontAwesomeIcon
            icon={faCaretDown}
            className="shrink-0"
            aria-hidden="true"
          />
        </button>
        {open && (
          <div
            id={menuId}
            className="mapl-user-menu absolute right-0 top-full z-50 mt-1 w-32 rounded-[var(--mapl-menu-radius)] border border-mapl-slate bg-mapl-surface p-1 text-sm text-deep-green"
          >
            <div className="flex flex-col gap-[4px]">
              {menuItems.map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={(event) => {
                    setOpen(false);
                    if (!item.onClick) return;
                    event.preventDefault();
                    // 보호 화면에서 나갈 때 로그인 후 돌아올 주소도 함께 넘긴다.
                    startTransition(() => {
                      if (logoutTo)
                        navigate(logoutTo, {
                          replace: true,
                          state:
                            logoutTo === "/login"
                              ? authReturnState(location)
                              : undefined,
                        });
                      item.onClick();
                    });
                  }}
                  className="rounded-md px-2 py-2 hover:bg-mapl-hover focus-visible:outline-2 focus-visible:outline-mapl-focus"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
      {(onMemberPage || onDemoCategory) && (
        <Link
          to={isDemo ? "/demo" : "/"}
          className="shrink-0 rounded-md px-2 py-1 hover:bg-mapl-on-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          달력
        </Link>
      )}
      <Link
        to={
          isBoardPage
            ? isDemo
              ? "/demo"
              : "/"
            : isDemo
              ? "/board?from=demo"
              : "/board"
        }
        className="shrink-0 rounded-md px-2 py-1 hover:bg-mapl-on-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {isBoardPage ? "달력" : "게시판"}
      </Link>
    </nav>
  );
}
