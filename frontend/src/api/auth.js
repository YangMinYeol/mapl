import { LoginExpiredError } from "../util/error";
import { ERROR_TYPE } from "../util/errorType";

const API_URL = import.meta.env.VITE_API_URL;
export const SESSION_EXPIRED_EVENT = "mapl:session-expired";
let session = new AbortController();
let screenOwner;

// 현재 화면의 계정을 인증 요청의 기준으로 삼는다.
export function bindAuthOwner(id) {
  screenOwner = id ?? null;
}

// 다른 탭에서 계정이 바뀌면 이전 화면의 요청을 중단한다.
function assertAuthOwner() {
  let stored;
  try {
    stored = JSON.parse(localStorage.getItem("user"));
  } catch {
    stored = null;
  }
  if ((stored?.id ?? null) !== screenOwner)
    throw new DOMException("계정이 변경됐어요.", "AbortError");
}

// 요청에 사용할 토큰이 현재 화면의 계정과 일치하는지 확인한다.
function assertTokenOwner(token) {
  if (!token) return;
  let claims;
  try {
    claims = JSON.parse(
      atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
    );
  } catch {
    return;
  }
  if (claims?.id !== screenOwner)
    throw new DOMException("계정이 변경됐어요.", "AbortError");
}

let pendingRefresh;
let pendingLogout;

// 이전 세션의 요청과 진행 중인 토큰 갱신을 취소한다.
export function resetAuthRequests() {
  session.abort();
  session = new AbortController();
  pendingRefresh = undefined;
}

// 서버에 갱신 쿠키 삭제를 요청한다.
export function clearRefreshCookie() {
  pendingLogout = fetch(`${API_URL}/api/user/logout`, {
    method: "POST",
    credentials: "include",
  }).catch((error) => console.warn("로그아웃 요청 실패", error));
}

// 이전 로그아웃 응답이 새 로그인 쿠키를 지우지 않도록 기다린다.
export async function waitForLogout() {
  await pendingLogout;
}

// 인증 요청이 만료되면 토큰을 갱신하고 한 번 더 시도한다.
export async function fetchWithAuth(url, options = {}) {
  assertAuthOwner();
  const sessionSignal = session.signal;
  const signal = options.signal
    ? AbortSignal.any([options.signal, sessionSignal])
    : sessionSignal;
  const accessToken = localStorage.getItem("accessToken");
  // 저장소에서 토큰을 지운 상태는 만료로 간주해 다시 발급하지 않는다.
  if (!accessToken) throw new DOMException("계정이 변경됐어요.", "AbortError");
  let response = await fetchWithToken(url, { ...options, signal }, accessToken);

  assertAuthOwner();
  if (response.status !== 401) return response;

  const data = await parseJsonSafely(response);
  sessionSignal.throwIfAborted();

  if (!isRetryableError(response, data)) return response;

  let newAccessToken = localStorage.getItem("accessToken");
  if (!newAccessToken || newAccessToken === accessToken) {
    // 동시에 만료된 요청은 갱신을 한 번만 하고, 종료된 세션은 새 세션의 갱신 상태를 지우지 않는다.
    pendingRefresh ??= refreshAccessToken(sessionSignal).finally(() => {
      if (!sessionSignal.aborted) pendingRefresh = undefined;
    });
    try {
      newAccessToken = await pendingRefresh;
    } catch (error) {
      sessionSignal.throwIfAborted();
      assertAuthOwner();
      if (error instanceof LoginExpiredError) expireSession();
      throw error;
    }
  }

  assertAuthOwner();
  response = await fetchWithToken(url, { ...options, signal }, newAccessToken);
  assertAuthOwner();
  if (
    response.status === 401 &&
    isRetryableError(response, await parseJsonSafely(response))
  ) {
    sessionSignal.throwIfAborted();
    expireSession();
    throw new LoginExpiredError();
  }
  return response;
}

// 인증 요청을 중단하고 화면에 세션 만료를 알린다.
function expireSession() {
  assertAuthOwner();
  if (session.signal.aborted) return;
  session.abort();
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

// 계정이 일치하는 토큰을 요청 헤더에 담는다.
function fetchWithToken(url, options, token) {
  assertTokenOwner(token);
  return fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

// 비밀번호 입력 오류와 토큰 갱신이 필요한 응답을 구분한다.
function isRetryableError(response, data) {
  return response.status === 401 && data.type !== ERROR_TYPE.INVALID_PASSWORD;
}

// 원본 응답을 보존하면서 오류 내용을 읽는다.
async function parseJsonSafely(response) {
  try {
    return await response.clone().json();
  } catch {
    return {};
  }
}

// 갱신 쿠키로 새 액세스 토큰을 받아 저장한다.
async function refreshAccessToken(signal) {
  const response = await fetch(`${API_URL}/api/user/refresh`, {
    method: "POST",
    credentials: "include",
    signal,
  });

  if (response.status === 401 || response.status === 403)
    throw new LoginExpiredError();
  if (!response.ok)
    throw new Error("로그인 상태를 확인하지 못했어요. 다시 시도해 주세요.");

  const { accessToken } = await response.json();
  signal.throwIfAborted();
  assertAuthOwner();
  assertTokenOwner(accessToken);
  localStorage.setItem("accessToken", accessToken);
  return accessToken;
}
