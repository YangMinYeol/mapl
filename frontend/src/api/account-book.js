import { fetchWithAuth } from "../api/auth";
const API_URL = import.meta.env.VITE_API_URL;

// 가계부 목록 불러오기
export async function fetchDashboardAccountBooks(userId, startDate, endDate) {
  const params = new URLSearchParams({
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  params.append("userId", userId.toString());
  if (startDate) params.append("startDate", startDate);
  if (endDate) params.append("endDate", endDate);

  const response = await fetchWithAuth(
    `${API_URL}/api/account-book?${params.toString()}`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    },
  );

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message);
  }
  return data;
}

// 달력 표기용 가계부 목록 불러오기
export async function fetchCalendarAccountBooks(userId, currentDate) {
  const params = new URLSearchParams({
    userId,
    currentDate,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  const response = await fetchWithAuth(
    `${API_URL}/api/account-book/calendar?${params}`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    },
  );
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message);
  }
  return data;
}

// 가계부 데이터 추가
export async function addAccountBookItem(accountItem) {
  try {
    const response = await fetchWithAuth(`${API_URL}/api/account-book/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(accountItem),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message);
    return data;
  } catch (error) {
    if (error instanceof TypeError || error instanceof SyntaxError) {
      throw new Error(
        "저장 여부를 확인할 수 없어요. 다시 저장하기 전에 거래 내역을 확인해 주세요.",
      );
    }
    throw error;
  }
}

// 가계부 항목 수정
export async function editAccountBookItem(accountItem) {
  const response = await fetchWithAuth(`${API_URL}/api/account-book/`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(accountItem),
  });

  const data = await response.json();

  if (!response.ok) {
    throw Object.assign(new Error(data.message), { status: response.status });
  }
  return data;
}

// 가계부 항목 삭제
export async function deleteAccountBookItem(itemId) {
  const response = await fetchWithAuth(`${API_URL}/api/account-book/`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ itemId }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message);
  }
  return data;
}
