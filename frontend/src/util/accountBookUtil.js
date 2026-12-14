export const ACCOUNTBOOK_MODAL_MODE = {
  ADD: "add",
  EDIT: "edit",
};

export const ACCOUNT_TYPE_FILTER = [
  { label: "전체", value: "all" },
  { label: "수입", value: "income" },
  { label: "지출", value: "expense" },
];

export const ACCOUNT_TYPE = {
  ALL: "all",
  INCOME: "income",
  EXPENSE: "expense",
};

export function getCategoryNameKey(name) {
  return name.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

// 편집을 시작할 때 보았던 거래 값을 보관한다.
export function getAccountBookSnapshot(item) {
  return {
    type: item.type,
    occurredAt: item.occurredDate ?? item.occurredAt,
    hasTime: item.hasTime,
    categoryId: item.categoryId,
    content: item.content,
    amount: item.amount,
  };
}
