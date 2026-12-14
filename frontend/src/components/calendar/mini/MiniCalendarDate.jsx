import { format, isBefore, isSameDay } from "date-fns";
import { getDateTextColor, getWeekDates } from "../../../util/calendarUtil";

export default function MiniCalendarDate({
  calendarDate,
  date,
  setDate,
  minDate,
}) {
  const weeks = getWeekDates(calendarDate);

  return (
    <div className="grid flex-1 auto-rows-fr h-36">
      {weeks.map((week, weekIndex) => (
        <div key={weekIndex} className="grid grid-cols-7">
          {week.map((d, index) => (
            <button
              type="button"
              disabled={Boolean(minDate && isBefore(d, minDate))}
              key={index}
              aria-label={format(d, "yyyy년 M월 d일")}
              aria-pressed={isSameDay(d, date)}
              className={`date-cell rounded flex flex-col items-center justify-center ${
                isSameDay(d, date)
                  ? "text-mapl-on-ink bg-deep-green"
                  : `hover:bg-mapl-hover bg-mapl-surface ${getDateTextColor(d, calendarDate)}`
              }`}
              onClick={() => setDate(d)}
            >
              {format(d, "d")}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
