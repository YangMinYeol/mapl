const API_URL = import.meta.env.VITE_API_URL;

// 단일 월 공휴일 요청
export const fetchHolidays = async (year, month) => {
  const path = `/api/holidays?year=${year}&month=${month}`;

  try {
    let response = await fetch(API_URL + path);
    // 로컬 서버에 공휴일 키가 없을 때만 연월로 공개 데이터를 조회한다.
    if (import.meta.env.DEV && response.status === 503) {
      response = await fetch("https://mapl.onrender.com" + path, {
        credentials: "omit",
      });
    }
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
