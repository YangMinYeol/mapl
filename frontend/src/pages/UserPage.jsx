import { useContext, useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import AccountBookCategory from "../components/account-book-category/AccountBookCategory";
import { UserContext } from "../context/UserContext";
import { PasswordCheck } from "../components/user/PasswordCheck";
import UserSidebar from "../components/user/UserSidebar";
import { getSelectedItemByPath } from "../util/userUtil";
import { ProfileEdit } from "../components/user/ProfileEdit";
import { authReturnState } from "../util/authDestination";
import NotFoundPage from "./NotFoundPage";

import "../styles/account-profile.css";

// 비밀번호 확인 결과는 이번 방문의 화면에만 보관한다.
function ProfileVisit({ user }) {
  const [verification, setVerification] = useState(null);
  const canEdit = user.socialOnly || Boolean(verification);

  useEffect(() => {
    function onRestore(event) {
      if (event.persisted) setVerification(null);
    }
    window.addEventListener("pageshow", onRestore);
    return () => window.removeEventListener("pageshow", onRestore);
  }, []);

  return (
    <div className="account-profile account-main account-surface category-report">
      <header className="category-report-heading">
        <div className="category-heading-copy">
          <h1>회원정보</h1>
          <p>
            {user.socialOnly
              ? "소셜 계정의 닉네임을 관리할 수 있어요."
              : canEdit
                ? "닉네임과 계정 정보를 관리할 수 있어요."
                : "회원정보를 수정하려면 현재 비밀번호를 입력해 주세요."}
          </p>
        </div>
      </header>
      {canEdit ? (
        <ProfileEdit
          verification={verification}
          onRecheck={() => setVerification(null)}
        />
      ) : (
        <PasswordCheck onVerified={setVerification} />
      )}
    </div>
  );
}

export default function UserPage() {
  const location = useLocation();
  const pathName = location.pathname;
  const selectedItem = getSelectedItemByPath(pathName);
  const { user } = useContext(UserContext);
  if (!user)
    return <Navigate to="/login" state={authReturnState(location)} replace />;

  return (
    <div className="account-page">
      <UserSidebar selectedItem={selectedItem} />
      <div className="account-content">
        <Routes>
          <Route
            path="accountbook/category"
            element={<AccountBookCategory />}
          />
          <Route
            path="profile"
            element={<ProfileVisit key={location.key} user={user} />}
          />
          <Route
            path="profile/edit"
            element={<Navigate to="/user/profile" replace />}
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
    </div>
  );
}
