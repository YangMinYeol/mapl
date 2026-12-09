import { useContext, useEffect, useState } from "react";
import { useMatch } from "react-router-dom";
import AccountBookCategory from "../components/account-book-category/AccountBookCategory";
import Header from "../components/layout/Header";
import UserSidebar from "../components/user/UserSidebar";
import { PlannerDataContext } from "../context/PlannerDataContext";
import { UserContext } from "../context/UserContext";
import MainPage from "../pages/MainPage";
import { ACCOUNT_TYPE } from "../util/accountBookUtil";
import { getSelectedItemByPath } from "../util/userUtil";
import {
  createPlannerDemo,
  DEMO_RESET_EVENT,
  getDemoStorageKey,
  loadPlannerDemo,
} from "./plannerDemo";
import { getActiveDemoProfile, publicDemoProfiles } from "./publicDemoProfiles";
import "./demo.css";

export default function DemoPage() {
  const { user } = useContext(UserContext);
  const profile = user ? null : getActiveDemoProfile();
  return <PlannerDemo key={profile ?? "guest"} profile={profile} />;
}

function PlannerDemo({ profile }) {
  const isCategory = Boolean(useMatch("/demo/categories"));
  const [data, setData] = useState(() => loadPlannerDemo(undefined, profile));
  const [revision, setRevision] = useState(0);
  const [repository] = useState(() =>
    createPlannerDemo(
      data,
      (next, { external } = {}) => {
        setData(next);
        if (external) setRevision((value) => value + 1);
      },
      profile,
    ),
  );
  useEffect(() => {
    function syncDemo(event) {
      if (event.key === getDemoStorageKey(profile) || event.key === null)
        repository.syncStorage();
    }
    window.addEventListener("storage", syncDemo);
    window.addEventListener(DEMO_RESET_EVENT, repository.syncStorage);
    return () => {
      window.removeEventListener("storage", syncDemo);
      window.removeEventListener(DEMO_RESET_EVENT, repository.syncStorage);
    };
  }, [repository, profile]);
  const balance = data.transactions.reduce(
    (sum, { type, amount }) =>
      sum + (type === ACCOUNT_TYPE.INCOME ? amount : -amount),
    0,
  );
  const demoAsset = { id: "demo", balance };
  const demoIdentity = profile
    ? { id: profile, nickname: publicDemoProfiles[profile].nickname }
    : undefined;

  function resetDemo() {
    repository.reset();
    setRevision((value) => value + 1);
  }

  return (
    <PlannerDataContext.Provider
      value={{ ...repository, demoAsset, demoCategories: data.categories }}
    >
      {isCategory ? (
        <div className="demo-layout">
          <Header isDemo onDemoReset={resetDemo} />
          <div className="account-page">
            <UserSidebar
              selectedItem={getSelectedItemByPath("/user/accountbook/category")}
              demoAsset={demoAsset}
              demoIdentity={demoIdentity}
            />
            <div className="account-content">
              <AccountBookCategory key={revision} />
            </div>
          </div>
        </div>
      ) : (
        <MainPage key={revision} />
      )}
    </PlannerDataContext.Provider>
  );
}
