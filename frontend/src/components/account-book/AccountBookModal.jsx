import { useEffect, useRef, useState } from "react";
import { useModal } from "../../context/ModalContext";
import {
  usePlannerAsset,
  usePlannerData,
  usePlannerUser,
} from "../../context/PlannerDataContext";
import { useAccountBookModalForm } from "../../hooks/useAccountBookModalForm";
import { useRefreshAfterChange } from "../../hooks/useRefreshAfterChange";
import { getActionError } from "../../util/error";
import {
  ACCOUNTBOOK_MODAL_MODE,
  ACCOUNT_TYPE,
  ACCOUNT_TYPE_FILTER,
  getAccountBookSnapshot,
} from "../../util/accountBookUtil";
import { combineDateAndTime, formatDateYYYYMMDD } from "../../util/dateUtil";
import RecordActions from "../common/modal/RecordActions";
import Dropdown from "../common/Dropdown";
import ModalLayout from "../common/modal/ModalLayout";
import DateTimeInput from "../memo/DateTimeInput";

const MAX_AMOUNT = 100000000;

export default function AccountBookModal({
  isOpen,
  onClose,
  mode,
  selectedDate,
  loadDashboardDatas,
  loadCalendarDatas,
  item,
  initialType,
}) {
  const {
    type,
    setType,
    date,
    setDate,
    time,
    setTime,
    hasTime,
    setHasTime,
    category,
    setCategoryId,
    content,
    setContent,
    amount,
    setAmount,
    isAmountError,
    setIsAmountError,
    showDateSelect,
    setShowDateSelect,
    categories,
    isLoading,
    setIsLoading,
  } = useAccountBookModalForm({
    mode,
    selectedDate,
    isOpen,
    item,
    initialType,
  });

  const user = usePlannerUser();
  const {
    ledgerApi: {
      addAccountBookItem,
      deleteAccountBookItem,
      editAccountBookItem,
    },
  } = usePlannerData();
  const { asset, updateAsset } = usePlannerAsset();
  const { notify } = useModal();
  const refresh = useRefreshAfterChange();
  const mutationPending = useRef(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [editConflict, setEditConflict] = useState(false);
  const isEdit = mode === ACCOUNTBOOK_MODAL_MODE.EDIT;
  const isExpense = type === ACCOUNT_TYPE.EXPENSE;
  const canSave = Boolean(
    category && (!hasTime || time) && (isEdit ? item?.id : asset?.id),
  );
  const saveDisabled = !canSave || editConflict;
  const [attemptedSave, setAttemptedSave] = useState(false);
  const amountInput = useRef(null);
  const contentInput = useRef(null);
  const amountError = isAmountError
    ? "1억 원 이하의 금액을 입력해 주세요."
    : attemptedSave && amount < 1
      ? "거래 금액을 입력해 주세요."
      : "";
  const contentError = attemptedSave && !content.trim();

  useEffect(() => {
    if (!isOpen) {
      setAttemptedSave(false);
      setEditConflict(false);
    }
  }, [isOpen]);

  // 저장된 거래와 자산을 함께 갱신한다.
  async function reloadAndClose() {
    onClose();
    void refresh(
      "거래에 변경 사항을 반영했어요. 화면을 갱신하지 못했어요.",
      () => updateAsset(user.id),
      loadDashboardDatas,
      loadCalendarDatas,
    );
  }

  const handleCategoryChange = (e) => {
    setCategoryId(Number(e.target.value));
  };

  const handleAmountChange = (e) => {
    const inputValue = e.target.value;
    const onlyNumbers = inputValue.replace(/\D/g, "");
    const amountNumber = onlyNumbers ? Number(onlyNumbers) : 0;

    setAmount(amountNumber);
    setIsAmountError(amountNumber > MAX_AMOUNT);
  };

  function saveAccountBook() {
    if (saveDisabled) return;
    setAttemptedSave(true);
    if (amount < 1 || isAmountError || !content.trim()) {
      (amount < 1 || isAmountError
        ? amountInput
        : contentInput
      ).current?.focus();
      return;
    }
    const data = {
      type,
      occurredAt: hasTime
        ? combineDateAndTime(date, time)
        : formatDateYYYYMMDD(date),
      hasTime,
      categoryId: category.id,
      content: content.trim(),
      amount,
    };
    return updateRecord(() =>
      isEdit
        ? editAccountBookItem({
            ...data,
            itemId: item.id,
            expected: getAccountBookSnapshot(item),
          })
        : addAccountBookItem({ ...data, userId: user.id, assetId: asset.id }),
    );
  }

  async function updateRecord(request, action = "save") {
    if (mutationPending.current) return;
    mutationPending.current = true;
    setIsLoading(true);
    setPendingAction(action);
    try {
      await request();
      await reloadAndClose();
    } catch (error) {
      if (action === "delete") throw error;
      if (isEdit && error.status === 409) {
        setEditConflict(true);
        void refresh(
          "최신 거래 내역을 불러오지 못했어요.",
          () => updateAsset(user.id),
          loadDashboardDatas,
          loadCalendarDatas,
        );
      }
      showFailure(error, "거래를 저장하지 못했어요. 다시 시도해 주세요.");
    } finally {
      mutationPending.current = false;
      setIsLoading(false);
      setPendingAction(null);
    }
  }

  function showFailure(error, fallback) {
    const message = getActionError(error, fallback);
    if (message) notify(message, "error");
  }

  return (
    <ModalLayout
      title="가계부"
      isOpen={isOpen}
      onClose={onClose}
      isLoading={isLoading}
      loadingInFooter
      content={
        <div className="record-fields">
          <section className="record-schedule" aria-label="거래 일시">
            <div className="record-field-heading">
              <h3>거래 일시</h3>
              <label className="record-switch">
                시간 미지정
                <input
                  type="checkbox"
                  checked={!hasTime}
                  onChange={(event) => setHasTime(!event.target.checked)}
                />
              </label>
            </div>
            <DateTimeInput
              label="거래"
              hideLabel
              showDateSelect={showDateSelect}
              setShowDateSelect={setShowDateSelect}
              date={date}
              setDate={setDate}
              time={time}
              setTime={setTime}
              allDay={!hasTime}
            />
          </section>
          <div className="record-amount-panel" data-type={type}>
            <div className="record-field-heading">
              <label htmlFor="ledger-amount">거래 금액</label>
              <div
                className="ledger-filters"
                role="group"
                aria-label="거래 구분"
              >
                {ACCOUNT_TYPE_FILTER.filter(
                  (option) => option.value !== ACCOUNT_TYPE.ALL,
                ).map((option) => (
                  <button
                    key={option.value}
                    aria-pressed={type === option.value}
                    onClick={() => {
                      if (type !== option.value) {
                        setType(option.value);
                        setCategoryId(null);
                      }
                    }}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="record-amount">
              <span aria-hidden="true">{isExpense ? "−" : "+"}</span>
              <input
                id="ledger-amount"
                ref={amountInput}
                inputMode="numeric"
                value={amount ? Number(amount).toLocaleString() : ""}
                onChange={handleAmountChange}
                placeholder="0"
                maxLength={11}
                aria-invalid={Boolean(amountError)}
                aria-describedby={
                  amountError ? "ledger-amount-error" : undefined
                }
              />
              <span>원</span>
            </div>
            {amountError && (
              <p className="record-error" id="ledger-amount-error" role="alert">
                {amountError}
              </p>
            )}
          </div>
          <div className="record-field">
            <label htmlFor="ledger-content">거래 내용</label>
            <input
              id="ledger-content"
              ref={contentInput}
              value={content}
              maxLength={50}
              aria-invalid={contentError}
              aria-describedby={
                contentError ? "ledger-content-error" : undefined
              }
              placeholder={isExpense ? "지출 내용 입력" : "수입 내용 입력"}
              onChange={(event) => setContent(event.target.value)}
            />
            {contentError && (
              <p
                className="record-error"
                id="ledger-content-error"
                role="alert"
              >
                거래 내용을 입력해 주세요.
              </p>
            )}
          </div>
          <div className="record-field">
            <label htmlFor="ledger-category">카테고리</label>
            <div className="record-category">
              <i
                aria-hidden="true"
                style={{ backgroundColor: category?.colorHex }}
              />
              <Dropdown
                className="mapl-dropdown--form"
                id="ledger-category"
                value={category?.id ?? ""}
                disabled={!categories.length}
                onChange={handleCategoryChange}
              >
                {!categories.length && (
                  <option value="">카테고리가 없습니다</option>
                )}
                {categories.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}
                  </option>
                ))}
              </Dropdown>
            </div>
          </div>
        </div>
      }
      footer={
        <RecordActions
          onDelete={
            isEdit
              ? () =>
                  updateRecord(() => deleteAccountBookItem(item.id), "delete")
              : undefined
          }
          deletePrompt="가계부 내역을 삭제할까요?"
          onClose={onClose}
          onDeleteError={(error) =>
            showFailure(error, "거래를 삭제하지 못했어요. 다시 시도해 주세요.")
          }
          onSave={saveAccountBook}
          disabled={saveDisabled}
          pending={pendingAction}
        />
      }
    />
  );
}
