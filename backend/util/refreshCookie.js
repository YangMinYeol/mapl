// 로그인과 로그아웃에서 같은 경로와 속성으로 갱신 쿠키를 다룬다.
const refreshCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "None",
  path: "/",
};

function setRefreshCookie(res, token) {
  res.cookie("refreshToken", token, refreshCookieOptions);
}

function clearRefreshCookie(res) {
  res.clearCookie("refreshToken", refreshCookieOptions);
}

module.exports = { setRefreshCookie, clearRefreshCookie };
