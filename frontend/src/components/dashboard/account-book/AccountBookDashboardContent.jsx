import { useRef, useState } from "react";
import {
  usePlannerAsset,
  usePlannerData,
  usePlannerUser,
} from "../../../context/PlannerDataContext";
import { useModal } from "../../../context/ModalContext";
import { useRefreshAfterChange } from "../../../hooks/useRefreshAfterChange";
import { getActionError, LoginExpiredError } from "../../../util/error";
import { useDelayedBusy } from "../../../hooks/useDelayedBusy";
import useCategoryStore from "../../../stores/useCategoryStore";
import BusyButton from "../../common/BusyButton";
import {
  ACCOUNTBOOK_MODAL_MODE,
  ACCOUNT_TYPE,
} from "../../../util/accountBookUtil";
import {
  getAccountBookDate,
  groupByMonth,
  groupByMonthWeek,
  groupByWeekday,
  groupByYear,
} from "../../../util/dateUtil";
import RecordSkeleton from "../RecordSkeleton";
import AccountBookModal from "../../account-book/AccountBookModal";
import AccountBookDashboardItem from "./AccountBookDashboardItem";
import { useNavigate } from "react-router-dom";

const { INCOME, EXPENSE, ALL } = ACCOUNT_TYPE;

// 전체, 수입, 지출 각각 개수와 합계 계산
function calcIncomeExpense(datas) {
  return datas.reduce(
    (acc, data) => {
      const { type, amount } = data;
      if (type === INCOME) {
        acc[INCOME].amount += amount;
        acc[INCOME].count += 1;
        acc[ALL].amount += amount;
        acc[ALL].count += 1;
      } else if (type === EXPENSE) {
        acc[EXPENSE].amount += amount;
        acc[EXPENSE].count += 1;
        acc[ALL].amount -= amount;
        acc[ALL].count += 1;
      }
      return acc;
    },
    {
      [INCOME]: { amount: 0, count: 0 },
      [EXPENSE]: { amount: 0, count: 0 },
      [ALL]: { amount: 0, count: 0 },
    },
  );
}

export default function AccountBookDashboardContent({
  dashboardDatas,
  selectedDate,
  loadDashboardDatas,
  loadCalendarDatas,
  selectedPeriod,
  filterType,
  feedback,
}) {
  const user = usePlannerUser();
  const {
    ledgerApi: { deleteAccountBookItem },
  } = usePlannerData();
  const [isDashboardModalOpen, setIsDashboardModalOpen] = useState(false);
  const [dashboardModalMode, setDashboardModalMode] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);
  const { openConfirm, notify } = useModal();
  const refresh = useRefreshAfterChange();
  const navigate = useNavigate();

  const { asset, status: assetStatus, updateAsset } = usePlannerAsset();
  const { demoUser } = usePlannerData();
  const fetchCategories = useCategoryStore((state) => state.fetchCategories);
  const [preparing, setPreparing] = useState(false);
  const [prepareError, setPrepareError] = useState(false);
  const prepareRequest = useRef(false);
  const showAssetLoading = useDelayedBusy(!asset && assetStatus === "loading");

  const filteredDatas =
    filterType === ACCOUNT_TYPE.ALL
      ? dashboardDatas
      : dashboardDatas.filter((data) => data.type === filterType);

  const accountSummary = calcIncomeExpense(filteredDatas);
  const emptyMessage = {
    [ALL]: "선택한 기간에 거래 내역이 없어요.",
    [INCOME]: "선택한 기간에 수입 내역이 없어요.",
    [EXPENSE]: "선택한 기간에 지출 내역이 없어요.",
  }[filterType];

  const sortedDatas = [...filteredDatas].sort(
    (a, b) => getAccountBookDate(a) - getAccountBookDate(b),
  );

  let groupedDatas = {};

  if (selectedPeriod.name === "Week") {
    groupedDatas = groupByWeekday(sortedDatas);
  } else if (selectedPeriod.name === "Month") {
    groupedDatas = groupByMonthWeek(sortedDatas);
  } else if (selectedPeriod.name === "Year") {
    groupedDatas = groupByMonth(sortedDatas);
  } else if (selectedPeriod.name === "Other") {
    groupedDatas = groupByYear(sortedDatas);
  }

  const handleAddAccountBook = async () => {
    if (prepareRequest.current) return;
    if (!user) {
      navigate("/login");
      return;
    }
    setPrepareError(false);
    if (demoUser) return openAccountBookModal();
    prepareRequest.current = true;
    setPreparing(true);
    try {
      await Promise.all([
        updateAsset(user.id, { refresh: false }),
        fetchCategories(user.id),
      ]);
      if (!useCategoryStore.getState().loaded) return;
      openAccountBookModal();
    } catch (error) {
      if (!(error instanceof LoginExpiredError) && error?.name !== "AbortError")
        setPrepareError(true);
    } finally {
      prepareRequest.current = false;
      setPreparing(false);
    }
  };

  // 모달 열기
  function openAccountBookModal() {
    setDashboardModalMode(ACCOUNTBOOK_MODAL_MODE.ADD);
    setIsDashboardModalOpen(true);
  }

  // 모달 닫기
  function closeAccountBookModal() {
    setIsDashboardModalOpen(false);
    setSelectedItem(null);
  }

  // 가계부 항목 편집
  function handleAccountItemEdit(item) {
    setDashboardModalMode(ACCOUNTBOOK_MODAL_MODE.EDIT);
    setIsDashboardModalOpen(true);
    setSelectedItem(item);
  }

  // 가계부 항목 삭제
  function handleAccountItemDelete(item) {
    openConfirm(
      "이 거래를 삭제할까요?",
      "삭제하면 자산 잔액에도 반영돼요.",
      async () => {
        await deleteAccountBookItem(item.id);
        void refresh(
          "거래를 삭제했어요. 화면을 갱신하지 못했어요.",
          () => updateAsset(user.id),
          loadDashboardDatas,
          loadCalendarDatas,
        );
      },
      undefined,
      {
        yes: "삭제",
        pending: true,
        onError: (error) => {
          const message = getActionError(
            error,
            "거래를 삭제하지 못했어요. 다시 시도해 주세요.",
          );
          if (message) notify(message, "error");
        },
      },
    );
  }

  return (
    <div className="ledger-content">
      <dl className="ledger-summary">
        {[
          [ALL, "차액", ""],
          [INCOME, "수입", "+"],
          [EXPENSE, "지출", "−"],
        ].map(([type, label, sign]) => (
          <div key={type} data-type={type}>
            <dt>
              {label}{" "}
              <span className="ledger-summary-value">
                {accountSummary[type].count}건
              </span>
              <span
                className="mapl-placeholder ledger-summary-skeleton ledger-summary-count-skeleton"
                aria-hidden="true"
              />
            </dt>
            <dd>
              <span className="ledger-summary-value">
                {accountSummary[type].amount > 0 && sign}
                {Number(accountSummary[type].amount).toLocaleString()}원
              </span>
              <span
                className="mapl-placeholder ledger-summary-skeleton ledger-summary-amount-skeleton"
                aria-hidden="true"
              />
            </dd>
          </div>
        ))}
      </dl>
      <div className="ledger-columns">
        <span>분류</span>
        <span>내용</span>
        <span>금액</span>
      </div>
      <div className="dashboard-main-content ledger-list">
        <RecordSkeleton ledger />
        {feedback}
        {sortedDatas.length === 0 && !feedback && (
          <p className="ledger-empty">{emptyMessage}</p>
        )}
        {selectedPeriod.name === "Day"
          ? sortedDatas.map((item) => (
              <AccountBookDashboardItem
                key={item.id}
                item={item}
                onEdit={handleAccountItemEdit}
                onDelete={handleAccountItemDelete}
              />
            ))
          : Object.entries(groupedDatas).map(
              ([groupTitle, items]) =>
                items.length > 0 && (
                  <div key={groupTitle}>
                    <div className="ledger-group">{groupTitle}</div>
                    {items.map((item) => (
                      <AccountBookDashboardItem
                        key={item.id}
                        item={item}
                        onEdit={handleAccountItemEdit}
                        onDelete={handleAccountItemDelete}
                      />
                    ))}
                  </div>
                ),
            )}
      </div>

      <div className="ledger-footer">
        <div>
          자산{" "}
          {asset ? (
            `${Number(asset.balance).toLocaleString()}원`
          ) : showAssetLoading ? (
            <span
              className="mapl-placeholder !inline-block"
              role="status"
              aria-label="자산 불러오는 중"
            />
          ) : (
            "—"
          )}
          {assetStatus === "error" && (
            <button
              type="button"
              className="mapl-button mapl-button-outline ml-2 px-2"
              onClick={() => void updateAsset(user.id).catch(() => {})}
            >
              다시 시도
            </button>
          )}
        </div>
        <BusyButton
          busy={preparing}
          aria-label="가계부 내역 추가"
          className="planner-action"
          onClick={handleAddAccountBook}
        >
          {prepareError ? "다시 시도" : "내역 추가"}
        </BusyButton>
      </div>

      {prepareError && (
        <p className="record-error px-3" role="alert">
          자산과 카테고리를 준비하지 못했어요.
        </p>
      )}
      <AccountBookModal
        isOpen={isDashboardModalOpen}
        onClose={closeAccountBookModal}
        mode={dashboardModalMode}
        selectedDate={selectedDate}
        loadDashboardDatas={loadDashboardDatas}
        loadCalendarDatas={loadCalendarDatas}
        item={selectedItem}
        initialType={
          filterType === ACCOUNT_TYPE.INCOME
            ? ACCOUNT_TYPE.INCOME
            : ACCOUNT_TYPE.EXPENSE
        }
      />
    </div>
  );
}
