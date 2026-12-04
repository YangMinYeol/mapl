import { useContext, useLayoutEffect, useState } from "react";
import { Navigate, Outlet, Route, Routes, useLocation, useMatch } from "react-router-dom";
import AccountBookCategory from "../components/account-book-category/AccountBookCategory";
import { UserContext } from "../context/UserContext";
import { PasswordCheck } from "../components/user/PasswordCheck";
import UserSidebar from "../components/user/UserSidebar";
import { getSelectedItemByPath } from "../util/userUtil";
import { ProfileEdit } from "../components/user/ProfileEdit";
import { authReturnState } from "../util/authDestination";

import "../styles/account-profile.css";

export default function UserPage() {
  const location = useLocation();
  const pathName = location.pathname;
  const selectedItem = getSelectedItemByPath(pathName);
  const { user } = useContext(UserContext);
  const [verifiedUserId, setVerifiedUserId] = useState(null);
  const isProfileEdit = Boolean(useMatch("/user/profile/edit"));
  useLayoutEffect(() => {
    if (!isProfileEdit) setVerifiedUserId(null);
  }, [isProfileEdit]);
  if (!user) return <Navigate to="/login" state={authReturnState(location)} replace />;
  if (isProfileEdit && verifiedUserId !== user.id) return <Navigate to="/user/profile" replace />;

  return (
    <div className="account-page">
      <UserSidebar selectedItem={selectedItem} />
      <div className="account-content">
        <Routes>
          <Route path="accountbook/category" element={<AccountBookCategory />} />
          <Route element={
            <div className="account-profile account-main account-surface category-report">
              <header className="category-report-heading">
                <div className="category-heading-copy">
                  <h1>회원정보</h1>
                  <p>{user.socialOnly ? "소셜 계정의 닉네임을 관리할 수 있어요." : isProfileEdit ? "닉네임과 계정 정보를 관리할 수 있어요." : "회원정보를 수정하려면 현재 비밀번호를 입력해 주세요."}</p>
                </div>
              </header>
              <Outlet />
            </div>
          }>
            <Route path="profile" element={user.socialOnly ? <ProfileEdit /> : <PasswordCheck onVerified={() => setVerifiedUserId(user.id)} />} />
            <Route path="profile/edit" element={<ProfileEdit />} />
          </Route>
        </Routes>
      </div>
    </div>
  );
}
