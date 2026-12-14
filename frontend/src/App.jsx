import {
  lazy,
  startTransition,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  createBrowserRouter,
  matchPath,
  Route,
  RouterProvider,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  bindAuthOwner,
  clearRefreshCookie,
  resetAuthRequests,
  SESSION_EXPIRED_EVENT,
} from "./api/auth";
import AlertModal from "./components/common/AlertModal";
import Loading from "./components/common/Loading";
import { DelayedFallback } from "./components/common/LoadFeedback";
import RetryBoundary from "./components/common/RetryBoundary";
import Footer from "./components/layout/Footer";
import Header from "./components/layout/Header";
import { ColorProvider } from "./context/ColorContext";
import { ModalProvider, useModal } from "./context/ModalContext";
import { UserContext } from "./context/UserContext";
import { demoColors } from "./demo/plannerDemo";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import NotFoundPage from "./pages/NotFoundPage";
import SignupPage from "./pages/SignupPage";
import useAssetStore from "./stores/useAssetStore";
import useCategoryStore from "./stores/useCategoryStore";
import {
  authReturnState,
  isProtectedSessionLocation,
} from "./util/authDestination";

const authPagePaths = [
  "/login",
  "/signup",
  "/social-login",
  "/account-recovery/id",
  "/account-recovery/password",
  "/account-recovery/reset",
];
const AccountRecoveryPage = lazy(() => import("./pages/AccountRecoveryPage"));
const BoardPage = lazy(() => import("./pages/BoardPage"));
const DemoPage = lazy(() => import("./demo/DemoPage"));
const MainPage = lazy(() => import("./pages/MainPage"));
const SocialLoginPage = lazy(() => import("./pages/SocialLoginPage"));
const UserPage = lazy(() => import("./pages/UserPage"));

// 체험 달력·카테고리·게시판 경로를 구분한다.
function getDemoRoutes({ pathname, search }) {
  return {
    demoPage: Boolean(
      matchPath("/demo", pathname) || matchPath("/demo/categories", pathname),
    ),
    demoBoard: Boolean(
      matchPath("/board", pathname) &&
      new URLSearchParams(search).get("from") === "demo",
    ),
  };
}

// 현재 경로와 로그인 상태에 맞춰 화면을 구성한다.
function AppContent({ expired }) {
  const location = useLocation();
  const { pathname } = location;
  const { demoPage, demoBoard } = getDemoRoutes(location);
  const isDemo = demoPage || demoBoard;
  const { user } = useContext(UserContext);
  const fetchCategories = useCategoryStore((state) => state.fetchCategories);
  const resetCategories = useCategoryStore((state) => state.resetCategories);

  const updateAsset = useAssetStore((state) => state.updateAsset);
  const resetAsset = useAssetStore((state) => state.resetAsset);

  const userId = user?.id;
  useEffect(() => {
    if (userId) {
      if (!isDemo) {
        void fetchCategories(userId).catch(() => {});
        void updateAsset(userId, { refresh: false }).catch(() => {});
      }
    } else {
      resetCategories();
      resetAsset();
    }
  }, [
    userId,
    isDemo,
    fetchCategories,
    resetCategories,
    updateAsset,
    resetAsset,
  ]);

  const showLanding = !user && Boolean(matchPath("/", pathname));
  const showDemoPlanner = Boolean(matchPath("/demo", pathname));
  const showPlanner =
    showDemoPlanner || Boolean(user && matchPath("/", pathname));
  const showBoard = Boolean(matchPath("/board", pathname));
  const showWorkspace =
    showBoard ||
    Boolean(user && matchPath("/user/accountbook/category", pathname));
  const isAuthPage = authPagePaths.some((path) => matchPath(path, pathname));
  const isUserPage = [
    "/user/profile",
    "/user/profile/edit",
    "/user/accountbook/category",
  ].some((path) => matchPath(path, pathname));

  if (
    !matchPath("/", pathname) &&
    !isAuthPage &&
    !isUserPage &&
    !isDemo &&
    !showBoard
  )
    return <NotFoundPage />;

  return (
    <RetryBoundary key={pathname} message="화면을 불러오지 못했어요.">
      <Suspense
        fallback={
          <DelayedFallback
            className={isAuthPage ? "auth-route-wait" : "app-page-wait"}
          >
            <Loading placement="inline" showLabel={false} />
          </DelayedFallback>
        }
      >
        <div
          className="flex flex-col app-container"
          data-planner-route={showPlanner || undefined}
          data-workspace-route={showWorkspace || undefined}
          data-board-route={showBoard || undefined}
          inert={expired ? "" : undefined}
        >
          {!isAuthPage && (!demoPage || showDemoPlanner) && (
            <Header
              isLanding={showLanding}
              isDemo={demoBoard || showDemoPlanner}
            />
          )}
          <div className="flex-1 content">
            <Routes>
              <Route path="/" element={user ? <MainPage /> : <LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/social-login" element={<SocialLoginPage />} />
              <Route
                path="/account-recovery/id"
                element={<AccountRecoveryPage key="id" mode="id" />}
              />
              <Route
                path="/account-recovery/password"
                element={<AccountRecoveryPage key="password" mode="password" />}
              />
              <Route
                path="/account-recovery/reset"
                element={<AccountRecoveryPage key="reset" mode="reset" />}
              />
              <Route path="/board" element={<BoardPage />} />
              <Route path="/demo" element={<DemoPage />} />
              <Route path="/demo/categories" element={<DemoPage />} />
              <Route path="/user/*" element={<UserPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </div>
          {!isAuthPage && !showLanding && <Footer />}
        </div>
      </Suspense>
    </RetryBoundary>
  );
}

// 세션 만료 안내와 로그인 화면 복귀를 관리한다.
function SessionContent() {
  const { user, logout } = useContext(UserContext);
  const { openSessionNotice } = useModal();
  const notified = useRef(false);
  const navigate = useNavigate();
  const [expired, setExpired] = useState(false);
  const location = useLocation();
  const { demoPage, demoBoard } = getDemoRoutes(location);
  const isDemo = demoPage || demoBoard;

  useEffect(() => {
    if (!user || expired) return;

    // 현재 화면에서 만료를 알리고 확인 후 로그인으로 이동한다.
    function onSessionExpired() {
      if (notified.current) return;
      notified.current = true;
      const returnState = authReturnState(location);
      setExpired(true);
      openSessionNotice(
        "로그인이 만료됐어요.",
        () => {
          startTransition(() => {
            navigate("/login", { replace: true, state: returnState });
            logout();
          });
        },
        "계속 이용하려면 다시 로그인해 주세요.",
      );
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
    return () =>
      window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
  }, [user, expired, logout, navigate, openSessionNotice, location]);

  return (
    <ColorProvider providedColors={isDemo ? demoColors : undefined}>
      <AppContent expired={expired} />
      <AlertModal />
    </ColorProvider>
  );
}

// 계정이 바뀌면 이전 계정의 모달 상태를 비운다.
function SessionRoot() {
  const { user } = useContext(UserContext);
  return (
    <ModalProvider key={user?.id ?? "guest"}>
      <SessionContent />
    </ModalProvider>
  );
}

const router = createBrowserRouter([{ path: "*", Component: SessionRoot }]);

function readStoredUser() {
  try {
    const stored = JSON.parse(localStorage.getItem("user"));
    return stored?.id && localStorage.getItem("accessToken") ? stored : null;
  } catch {
    return null;
  }
}

// 로그인 상태를 관리하고 다른 탭의 계정 변경을 반영한다.
export default function App() {
  const [user, setUser] = useState(readStoredUser);

  useLayoutEffect(() => {
    bindAuthOwner(user?.id);

    // 다른 탭에서 계정이 바뀌면 이전 요청과 캐시를 정리한다.
    function syncAccount() {
      const next = readStoredUser();
      if ((next?.id ?? null) === (user?.id ?? null)) return;
      resetAuthRequests();
      useCategoryStore.getState().resetCategories();
      useAssetStore.getState().resetAsset();
      const location = router.state.location;
      if (user?.id && !next && isProtectedSessionLocation(location)) {
        void router.navigate("/login", {
          replace: true,
          state: authReturnState(location),
        });
      }
      setUser(next);
    }
    function onStorage(event) {
      if (
        event.storageArea === localStorage &&
        (event.key === null ||
          event.key === "user" ||
          event.key === "accessToken")
      ) {
        syncAccount();
      }
    }
    window.addEventListener("storage", onStorage);
    // 같은 탭에서 개발자 도구로 삭제한 경우에는 storage 이벤트가 오지 않는다.
    const timer = user?.id ? window.setInterval(syncAccount, 1000) : undefined;
    return () => {
      window.removeEventListener("storage", onStorage);
      window.clearInterval(timer);
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user) return;
    try {
      const stored = JSON.parse(localStorage.getItem("user"));
      if (stored?.id === user.id && stored.nickname !== user.nickname) {
        localStorage.setItem(
          "user",
          JSON.stringify({ ...stored, nickname: user.nickname }),
        );
      }
    } catch {
      return;
    }
  }, [user]);

  // 현재 계정의 요청과 저장된 인증 정보를 정리한다.
  const logout = useCallback(() => {
    resetAuthRequests();
    useCategoryStore.getState().resetCategories();
    useAssetStore.getState().resetAsset();
    localStorage.removeItem("user");
    localStorage.removeItem("accessToken");
    setUser(null);
    void clearRefreshCookie();
  }, []);

  return (
    <UserContext.Provider value={{ user, setUser, logout }}>
      <RouterProvider router={router} />
    </UserContext.Provider>
  );
}
