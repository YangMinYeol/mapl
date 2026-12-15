const API_URL = import.meta.env.VITE_API_URL;

// 단일 월 공휴일 요청
export const fetchHolidays = async (year, month) => {
  const url = `${API_URL}/api/holidays?year=${year}&month=${month}`;

  try {
    const response = await fetch(url);
    if (!response.ok) return [];
    return await response.json();
  } catch (error) {
    console.error("공휴일 요청 실패:", error);
    return [];
  }
};

// 달력에 걸쳐 보이는 이전·현재·다음 달을 요청한다.
export async function fetchMultipleMonthsHolidays(year, month) {
  const months = [-1, 0, 1].map(
    (offset) => new Date(year, month - 1 + offset, 1),
  );
  const lists = await Promise.all(
    months.map((date) =>
      fetchHolidays(date.getFullYear(), date.getMonth() + 1),
    ),
  );
  return lists.flat();
}
