const zoneLessTimestamp =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/;
const pad = (value) => String(value).padStart(2, "0");

export function formatBoardTime(value, now, exact = false) {
  if (!value) return null;
  // 기존 게시글 DB는 GMT의 시각을 시간대 표기 없이 반환한다.
  const normalized = zoneLessTimestamp.test(value)
    ? `${value.replace(" ", "T")}Z`
    : value;
  const date = new Date(normalized);
  if (!Number.isFinite(date.getTime())) return null;

  const year = date.getFullYear();
  const monthDay = `${pad(date.getMonth() + 1)}.${pad(date.getDate())}`;
  const full = `${year}.${monthDay} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  let label = full;

  if (!exact) {
    label = `${year}.${monthDay}`;
    if (date.toDateString() === now.toDateString()) {
      const minutes = Math.floor((now - date) / 60000);
      label =
        minutes < 1
          ? "방금 전"
          : minutes < 60
            ? `${minutes}분 전`
            : `${Math.floor(minutes / 60)}시간 전`;
    }
  }

  return { label, full, iso: date.toISOString() };
}
