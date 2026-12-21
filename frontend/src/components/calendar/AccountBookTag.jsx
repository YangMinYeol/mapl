import { ACCOUNT_TYPE } from "../../util/accountBookUtil";
import Tooltip from "../common/Tooltip";
import { extractDateAndTime, getAccountBookDate } from "../../util/dateUtil";

export default function AccountBookTag({ tag, onClick }) {
  const amountPrefix = tag.type === ACCOUNT_TYPE.EXPENSE ? "-" : "+";
  const accountTag = (
    <button
      type="button"
      aria-label={tag.content || tag.categoryName}
      data-palette-color={tag.colorId != null || undefined}
      data-calendar-tag="daily"
      className="cursor-pointer text-right text-mapl-on-ink rounded mx-1 px-1 h-5 truncate"
      style={
        tag ? { backgroundColor: tag.colorHex, "--tag-ink": tag.colorHex } : {}
      }
      onClick={(event) => {
        event.stopPropagation();
        onClick(tag);
      }}
    >
      {amountPrefix}
      {tag.amount?.toLocaleString()}원
    </button>
  );

  const { date, time } = extractDateAndTime(getAccountBookDate(tag));
  return (
    <Tooltip
      content={
        <>
          <strong>
            {tag.categoryName}
            {tag.content && ` · ${tag.content}`}
          </strong>
          <div>
            일시 · {date}
            {tag.hasTime === false ? "" : ` ${time}`}
          </div>
        </>
      }
    >
      {accountTag}
    </Tooltip>
  );
}
