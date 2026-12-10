import { fetchWithAuth } from "./auth";
import { DEFAULT_COLOR_ID } from "../util/util";

const MEMO_URL = `${import.meta.env.VITE_API_URL}/api/memo`;

// 미루기 충돌 시 화면에서 최신 일정을 다시 조회할 수 있도록 응답 상태를 함께 전달한다.
async function requestMemo(path, method = "GET", body) {
  const response = await fetchWithAuth(`${MEMO_URL}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok)
    throw Object.assign(new Error(data.message), { status: response.status });
  return data;
}

export function fetchDashboardMemos(userId, selectedDate) {
  const query = new URLSearchParams({ userId, selectedDate });
  return requestMemo(`/?${query}`);
}

export function fetchCalendarMemos(userId, currentDate) {
  const query = new URLSearchParams({ userId, currentDate });
  return requestMemo(`/calendar?${query}`);
}

export async function addMemo(memos) {
  const records = memos.map((memo) => ({ colorId: DEFAULT_COLOR_ID, ...memo }));
  return requestMemo("/", "POST", records);
}

export function updateMemo(memo) {
  return requestMemo("/", "PATCH", memo);
}

export function deleteMemo(memoId) {
  return requestMemo("/", "DELETE", { memoId });
}

// 서버가 현재도 같은 그룹에 속하는지 확인하도록 선택한 메모의 ID를 함께 보낸다.
export function deleteLinkedMemos(linkId, memoId) {
  return requestMemo(`/linked/${linkId}`, "DELETE", { memoId });
}

export function setMemoCompletion(memoId, completed) {
  return requestMemo("/complete", "POST", { memoId, completed });
}

export function setLinkedMemosCompletion(linkId, memoId, completed) {
  return requestMemo("/complete-linked", "POST", { linkId, memoId, completed });
}

export function postponeMemo(change) {
  return requestMemo("/postpone", "POST", change);
}

export function fetchLinkedMemos(linkId) {
  return requestMemo(`/linked/${linkId}`);
}

export function unlinkMemo(memoId, linkId) {
  return requestMemo("/unlink", "POST", { memoId, linkId });
}
