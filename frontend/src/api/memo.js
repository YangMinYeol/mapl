import { fetchWithAuth } from "../api/auth";
import { DEFAULT_COLOR_ID } from "../util/util";
const API_URL = import.meta.env.VITE_API_URL;

// 메모 목록 불러오기
export async function fetchDashboardMemos(userId, selectedDate) {
  const response = await fetchWithAuth(
    `${API_URL}/api/memo/?userId=${userId}&selectedDate=${selectedDate}`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message);
  }
  return data;
}

// 달력 표기용 메모 목록 불러오기
export async function fetchCalendarMemos(userId, currentDate) {
  const response = await fetchWithAuth(
    `${API_URL}/api/memo/calendar?userId=${userId}&currentDate=${currentDate}`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    }
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.message);
  return data;
}

// 메모 추가
export async function addMemo(memoArray) {
  const response = await fetchWithAuth(`${API_URL}/api/memo/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(memoArray.map((memo) => ({
      colorId: DEFAULT_COLOR_ID,
      ...memo,
    }))),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message);
  }
  return data;
}

// 메모 수정
export async function updateMemo(memoData) {
  const response = await fetchWithAuth(`${API_URL}/api/memo/`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(memoData),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message);
  }
  return data;
}

// 메모 삭제
export async function deleteMemo(memoId) {
  const response = await fetchWithAuth(`${API_URL}/api/memo/`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ memoId }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message);
  }
  return data;
}

// 링크된 메모 일괄 삭제
export async function deleteLinkedMemos(linkId, memoId) {
  const response = await fetchWithAuth(`${API_URL}/api/memo/linked/${linkId}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ memoId }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message);
  }
  return data;
}

// 메모 완료 상태 변경
export async function setMemoCompletion(memoId, completed) {
  const response = await fetchWithAuth(`${API_URL}/api/memo/complete`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ memoId, completed }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message);
  }
  return data;
}

// 링크된 메모 완료 상태 일괄 변경
export async function setLinkedMemosCompletion(linkId, memoId, completed) {
  const response = await fetchWithAuth(`${API_URL}/api/memo/complete-linked`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ linkId, memoId, completed }),
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message);
  }
  return data;
}

// 메모 미루기
export async function postponeMemo(memoId, newStartDate, newEndDate) {
  const response = await fetchWithAuth(`${API_URL}/api/memo/postpone`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      memoId,
      startDate: newStartDate,
      endDate: newEndDate,
    }),
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message);
  }
  return data;
}

// 링크되어있는 메모 목록 불러오기
export async function fetchLinkedMemos(linkId) {
  const response = await fetchWithAuth(`${API_URL}/api/memo/linked/${linkId}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message);
  }
  return data;
}

// 링크 되어있는 메모 링크 해제
export async function unlinkMemo(memoId, linkId) {
  const response = await fetchWithAuth(`${API_URL}/api/memo/unlink`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ memoId, linkId }),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message);
  }
  return data;
}
