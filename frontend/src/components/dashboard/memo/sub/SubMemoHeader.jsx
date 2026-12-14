import { getPeriodDisplayName } from "../../../../util/periodUtil";
import Dropdown from "../../../common/Dropdown";
import Tooltip from "../../../common/Tooltip";

export default function SubMemoHeader({
  filterPeriods,
  selectedValue,
  handleChange,
  handleAddMemo,
  isImporting,
  isBucketList,
}) {
  return (
    <div className="flex p-2 border-b header border-mapl-slate h-[40px]">
      <div className="w-14/16">
        {isBucketList ? (
          <h2 className="px-1 text-sm font-medium leading-6">
            버킷리스트 한마디
          </h2>
        ) : (
          <Dropdown
            compact
            aria-label="상위 메모 기간"
            value={selectedValue}
            onChange={handleChange}
          >
            {filterPeriods.map((period) => (
              <option key={period.id} value={period.id}>
                {getPeriodDisplayName(period.name, "memo")}
              </option>
            ))}
          </Dropdown>
        )}
      </div>
      <div className="ml-auto flex items-center">
        {!isBucketList && handleAddMemo && (
          <button
            type="button"
            className="planner-action"
            onClick={handleAddMemo}
            disabled={isImporting}
            aria-busy={isImporting}
          >
            가져오기
          </button>
        )}
        {!isBucketList && !handleAddMemo && (
          <Tooltip
            triggerLabel="메모 가져오기 안내"
            content={
              <>
                메모를 가져오려면
                <br />
                실제 계정으로 로그인해 주세요.
              </>
            }
          />
        )}
      </div>
    </div>
  );
}
