import { getHolidayNames } from "../../util/calendarTagUtil";
import { format, isSameMonth, isToday } from "date-fns";
import { useLayoutEffect, useRef, useState } from "react";
import { TAG_TYPE } from "../../constants/tag";
import { getDateKey, getDateTextColor } from "../../util/calendarUtil";
import Tooltip from "../common/Tooltip";

function HolidayLabel({ name, children }) {
  const label = useRef(null);
  const [clipped, setClipped] = useState(false);

  useLayoutEffect(() => {
    if (!name) return;
    const text = label.current.querySelector(".date-holiday");
    const measure = () => setClipped(text.scrollWidth > text.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(text);
    return () => observer.disconnect();
  }, [name]);

  if (!name) return children;
  return (
    <div ref={label}>
      <Tooltip content={clipped ? name : null}>{children}</Tooltip>
    </div>
  );
}

export default function CalendarDate({
  weeks,
  selectedDate,
  currentDate,
  holidays,
  tagMap,
  tagMaxCount,
  onTagCapacityChange,
  onDateClick,
  onMoreClick = onDateClick,
  onTagClick,
  TagComponent,
  ModalComponent,
  modalProps,
  isModalOpen,
  closeModal,
}) {
  const holidayNames = getHolidayNames(holidays);
  const gridRef = useRef(null);
  const firstTagArea = useRef(null);
  const [activeRange, setActiveRange] = useState(null);
  const monthIndex = currentDate.getFullYear() * 12 + currentDate.getMonth();
  const previousMonth = useRef(monthIndex);

  useLayoutEffect(() => {
    const monthChanged = monthIndex !== previousMonth.current;
    previousMonth.current = monthIndex;
    if (
      !monthChanged ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;

    const animation = gridRef.current.animate(
      [{ opacity: 0.86 }, { opacity: 1 }],
      { duration: 180, easing: "ease-out" },
    );
    return () => animation.cancel();
  }, [monthIndex]);

  useLayoutEffect(() => {
    const area = firstTagArea.current;

    // 칸마다 높이가 조금씩 달라 가장 낮은 칸을 기준으로 잡아야 기간 메모가 같은 줄에 이어진다.
    function measureCapacity() {
      const styles = getComputedStyle(area);
      const row = parseFloat(styles.getPropertyValue("--calendar-tag-height"));
      const gap = parseFloat(styles.getPropertyValue("--calendar-tag-gap"));
      const height = Math.min(
        ...Array.from(
          gridRef.current.querySelectorAll(".calendar-tag-area"),
          (cell) => cell.getBoundingClientRect().height,
        ),
      );
      // 마지막 태그 아래에는 간격이 필요 없어 높이에 간격 한 번을 더한다.
      onTagCapacityChange(
        Math.max(1, Math.floor((height + gap) / (row + gap))),
      );
    }

    measureCapacity();
    const observer = new ResizeObserver(measureCapacity);
    observer.observe(area);
    observer.observe(gridRef.current);
    return () => observer.disconnect();
  }, [onTagCapacityChange, weeks.length]);

  return (
    <div
      ref={gridRef}
      className="planner-date-grid grid flex-1 gap-[1px] bg-mapl-slate"
    >
      {weeks.map((week, weekIndex) => (
        <div key={weekIndex} className="grid grid-cols-7">
          {week.map((date, dateIndex) => {
            const key = getDateKey(date);
            const holiday = holidayNames[key];
            const selected = key === selectedDate;
            const tags = tagMap[key] ?? new Array(tagMaxCount).fill(null);

            return (
              <div
                key={dateIndex}
                data-selected={selected || undefined}
                data-outside-month={
                  !isSameMonth(date, currentDate) || undefined
                }
                className={`date-cell flex flex-col h-full ${
                  selected
                    ? "bg-mapl-selected"
                    : "hover:bg-mapl-hover bg-mapl-surface"
                }`}
                onClick={() => onDateClick(date)}
              >
                <HolidayLabel name={holiday}>
                  <button
                    type="button"
                    aria-label={[format(date, "yyyy년 M월 d일"), holiday]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={
                      holiday
                        ? (event) =>
                            event.currentTarget.focus({ preventScroll: true })
                        : undefined
                    }
                    aria-pressed={selected}
                    aria-current={isToday(date) ? "date" : undefined}
                    className={`flex items-center date-label hover:cursor-default ${getDateTextColor(
                      date,
                      currentDate,
                      Boolean(holiday),
                    )}`}
                  >
                    <span className="date-number">{format(date, "d")}</span>
                    {holiday && (
                      <span className="date-holiday truncate">{holiday}</span>
                    )}
                  </button>
                </HolidayLabel>

                <div
                  className="calendar-tag-area"
                  ref={
                    weekIndex === 0 && dateIndex === 0
                      ? firstTagArea
                      : undefined
                  }
                >
                  <div className="calendar-tag-slots">
                    {tags.map((tag, i) =>
                      tag?.type === TAG_TYPE.MORE ? (
                        <button
                          key={tag.id}
                          type="button"
                          className="calendar-more mx-1 px-1 h-5 truncate"
                          aria-label={`${format(date, "yyyy년 M월 d일")} 기록 더 보기 (${tag.content})`}
                          aria-controls="planner-dashboard"
                          onClick={(event) => {
                            event.stopPropagation();
                            onMoreClick(date);
                            if (
                              window.matchMedia("(max-width: 1023.98px)")
                                .matches
                            ) {
                              document
                                .getElementById("planner-dashboard")
                                ?.focus();
                            }
                          }}
                        >
                          {tag.content.replace(/개$/, "")}
                        </button>
                      ) : tag ? (
                        <TagComponent
                          key={tag.id}
                          tag={tag}
                          date={date}
                          onClick={() => onTagClick(tag)}
                          rangeActive={
                            tag.type === TAG_TYPE.RANGE &&
                            tag.id === activeRange
                          }
                          onRangeChange={setActiveRange}
                        />
                      ) : (
                        <div
                          key={`placeholder-${i}`}
                          className="h-5 px-1 mx-1"
                        />
                      ),
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ))}

      {isModalOpen && (
        <ModalComponent
          isOpen={isModalOpen}
          onClose={closeModal}
          {...modalProps}
        />
      )}
    </div>
  );
}
