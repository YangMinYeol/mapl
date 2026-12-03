import { useEffect, useState } from "react";
import { useMatch } from "react-router-dom";
import AccountBookCategory from "../components/account-book-category/AccountBookCategory";
import Header from "../components/layout/Header";
import UserSidebar from "../components/user/UserSidebar";
import { PlannerDataContext } from "../context/PlannerDataContext";
import MainPage from "../pages/MainPage";
import { ACCOUNT_TYPE } from "../util/accountBookUtil";
import { getSelectedItemByPath } from "../util/userUtil";
import { createPlannerDemo, demoStorageKey, loadPlannerDemo } from "./plannerDemo";
import "./demo.css";

export default function DemoPage() {
  const isCategory = Boolean(useMatch("/demo/categories"));
  const [data, setData] = useState(loadPlannerDemo);
  const [revision, setRevision] = useState(0);
  const [repository] = useState(() => createPlannerDemo(data, (next, { external } = {}) => {
    setData(next);
    if (external) setRevision((value) => value + 1);
  }));
  useEffect(() => {
    function syncDemo(event) {
      if (event.key === demoStorageKey || event.key === null) repository.syncStorage();
    }
    window.addEventListener("storage", syncDemo);
    return () => window.removeEventListener("storage", syncDemo);
  }, [repository]);
  const balance = data.transactions.reduce((sum, { type, amount }) => (
    sum + (type === ACCOUNT_TYPE.INCOME ? amount : -amount)
  ), 0);
  const demoAsset = { id: "demo", balance };

  function resetDemo() {
    repository.reset();
    setRevision((value) => value + 1);
  }

  return (
    <PlannerDataContext.Provider value={{ ...repository, demoAsset, demoCategories: data.categories }}>
      <div className="demo-layout">
        <Header isDemo onDemoReset={resetDemo} />
        {isCategory
          ? <div className="account-page">
              <UserSidebar selectedItem={getSelectedItemByPath("/user/accountbook/category")} demoAsset={demoAsset} />
              <div className="account-content">
                <AccountBookCategory key={revision} />
              </div>
            </div>
          : <MainPage key={revision} />}
      </div>
    </PlannerDataContext.Provider>
  );
}
