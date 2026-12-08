import { lazy, startTransition, Suspense, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createBrowserRouter, matchPath, Route, RouterProvider, Routes, useLocation, useNavigate } from "react-router-dom";
import { clearRefreshCookie, resetAuthRequests, SESSION_EXPIRED_EVENT } from "./api/auth";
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
import SignupPage from "./pages/SignupPage";
import useAssetStore from "./stores/useAssetStore";
import useCategoryStore from "./stores/useCategoryStore";
import { authReturnState } from "./util/authDestination";

const authPagePaths = ["/login", "/signup", "/social-login", "/account-recovery/*"];
const AccountRecoveryPage = lazy(() => import("./pages/AccountRecoveryPage"));
const BoardPage = lazy(() => import("./pages/BoardPage"));
const DemoPage = lazy(() => import("./demo/DemoPage"));
const MainPage = lazy(() => import("./pages/MainPage"));
const SocialLoginPage = lazy(() => import("./pages/SocialLoginPage"));
const UserPage = lazy(() => import("./pages/UserPage"));

function getDemoRoutes({ pathname, search }) {
  return {
    demoPage: Boolean(matchPath("/demo", pathname) || matchPath("/demo/categories", pathname)),
    demoBoard: Boolean(matchPath("/board", pathname) && new URLSearchParams(search).get("from") === "demo"),
  };
}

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

  useEffect(() => {
    if (user) localStorage.setItem("user", JSON.stringify(user));
    else localStorage.removeItem("user");
  }, [user]);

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
  }, [userId, isDemo, fetchCategories, resetCategories, updateAsset, resetAsset]);

  const showLanding = !user && Boolean(matchPath("/", pathname));
  const showDemoPlanner = Boolean(matchPath("/demo", pathname));
  const showPlanner = showDemoPlanner || Boolean(user && matchPath("/", pathname));
  const showBoard = Boolean(matchPath("/board", pathname));
  const showWorkspace = showBoard || Boolean(user && matchPath("/user/accountbook/category", pathname));
  const isAuthPage = authPagePaths.some((path) => matchPath(path, pathname));

  return (
    <div className="flex flex-col app-container" data-planner-route={showPlanner || undefined}
      data-workspace-route={showWorkspace || undefined} data-board-route={showBoard || undefined}
      inert={expired ? "" : undefined}>
      {!isAuthPage && (!demoPage || showDemoPlanner) && <Header isLanding={showLanding} isDemo={demoBoard || showDemoPlanner} />}
      <div className="flex-1 content">
        <RetryBoundary key={pathname} message="화면을 불러오지 못했어요.">
        <Suspense fallback={<DelayedFallback className={isAuthPage ? "auth-route-wait" : "route-wait"}><Loading placement="inline" showLabel={false} /></DelayedFallback>}>
          <Routes>
            <Route path="/" element={user ? <MainPage /> : <LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/social-login" element={<SocialLoginPage />} />
            <Route path="/account-recovery/id" element={<AccountRecoveryPage key="id" mode="id" />} />
            <Route path="/account-recovery/password" element={<AccountRecoveryPage key="password" mode="password" />} />
            <Route path="/account-recovery/reset" element={<AccountRecoveryPage key="reset" mode="reset" />} />
            <Route path="/board" element={<BoardPage />} />
            <Route path="/demo" element={<DemoPage />} />
            <Route path="/demo/categories" element={<DemoPage />} />
            <Route path="/user/*" element={<UserPage />} />
          </Routes>
        </Suspense>
        </RetryBoundary>
      </div>
      {!isAuthPage && !showLanding && <Footer />}
    </div>
  );
}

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
    function onSessionExpired() {
      if (notified.current) return;
      notified.current = true;
      const returnState = authReturnState(location);
      localStorage.removeItem("user");
      localStorage.removeItem("accessToken");
      setExpired(true);
      openSessionNotice("로그인이 만료됐어요.", () => {
        startTransition(() => {
          navigate("/login", { replace: true, state: returnState });
          logout();
        });
      }, "계속 이용하려면 다시 로그인해 주세요.");
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
  }, [user, expired, logout, navigate, openSessionNotice, location]);

  return (
    <ColorProvider providedColors={isDemo ? demoColors : undefined}>
      <AppContent expired={expired} />
      <AlertModal />
    </ColorProvider>
  );
}

function SessionRoot() {
  const { user } = useContext(UserContext);
  return <ModalProvider key={user?.id ?? "guest"}><SessionContent /></ModalProvider>;
}

const router = createBrowserRouter([{ path: "*", Component: SessionRoot }]);

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const storedUser = JSON.parse(localStorage.getItem("user"));
      return storedUser?.id ? storedUser : null;
    } catch {
      return null;
    }
  });

  // 로그아웃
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
