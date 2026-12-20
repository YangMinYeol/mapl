import { formatDateYYYYMMDD } from "../../util/dateUtil";
import { formatTimeTo12Hour } from "../../util/timeUtil";
import { faLink } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { TAG_TYPE } from "../../constants/tag";
import Tooltip from "../common/Tooltip";

function getMemoTagClass(isStart, isEnd) {
  return [
    "text-mapl-on-ink",
    isStart ? "rounded-l ml-1" : "",
    isEnd ? "rounded-r mr-1" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export default function MemoTag({
  tag,
  date,
  onClick,
  rangeActive,
  onRangeChange,
}) {
  const day = formatDateYYYYMMDD(date);
  const isStart = tag.startDate && day === formatDateYYYYMMDD(tag.startDate);
  const isEnd = tag.endDate && day === formatDateYYYYMMDD(tag.endDate);
  const shouldShow = tag.content && (isStart || date.getDay() === 0);
  const range = tag.type === TAG_TYPE.RANGE;
  const memoTag = (
    <button
      type="button"
      aria-label={tag.isLinked ? "연결된 메모: " + tag.content : tag.content}
      data-palette-color={tag?.colorId != null || undefined}
      data-calendar-tag={range ? "range" : "daily"}
      data-range-active={rangeActive || undefined}
      className={`block w-auto max-w-full text-left px-1 h-5 truncate ${getMemoTagClass(isStart, isEnd)} cursor-pointer`}
      style={
        tag ? { backgroundColor: tag.colorHex, "--tag-ink": tag.colorHex } : {}
      }
      onClick={(event) => {
        event.stopPropagation();
        onClick(tag);
      }}
      onPointerEnter={range ? () => onRangeChange(tag.id) : undefined}
      onPointerLeave={range ? () => onRangeChange(null) : undefined}
      onFocus={range ? () => onRangeChange(tag.id) : undefined}
      onBlur={range ? () => onRangeChange(null) : undefined}
    >
      {shouldShow &&
        (tag.isLinked ? (
          <span className="flex h-full min-w-0 items-center gap-1">
            <FontAwesomeIcon
              icon={faLink}
              className="shrink-0 text-[0.7em]"
              aria-hidden="true"
            />
            <span className="min-w-0 truncate">{tag.content}</span>
          </span>
        ) : (
          tag.content
        ))}
    </button>
  );

  return (
    <Tooltip
      content={
        <>
          <strong>{tag.content}</strong>
          <div>
            시작 · {formatDateYYYYMMDD(tag.startDate)}{" "}
            {formatTimeTo12Hour(tag.startTime)}
          </div>
          <div>
            종료 · {formatDateYYYYMMDD(tag.endDate)}{" "}
            {formatTimeTo12Hour(tag.endTime)}
          </div>
        </>
      }
    >
      {memoTag}
    </Tooltip>
  );
}
