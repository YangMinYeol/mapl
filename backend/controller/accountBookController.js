const accountBookModel = require("../model/accountBookModel");

function validateRecord(content, amount) {
  if (
    typeof content !== "string" ||
    !content.trim() ||
    content.trim().length > 50
  ) {
    return "거래 내용을 1~50자로 입력해 주세요.";
  }
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 100000000) {
    return "거래 금액은 1원 이상 1억 원 이하로 입력해 주세요.";
  }
  return null;
}

// 대시보드용 가계부 목록 불러오기
async function getDashboardAccountBooks(req, res) {
  const { startDate, endDate } = req.query;
  try {
    const result = await accountBookModel.getDashboardAccountBooks(
      req.user.id,
      startDate,
      endDate,
      req.query.timeZone,
    );

    return res.status(200).json(result);
  } catch (error) {
    console.error("가계부 목록 오류:", error);
    return res
      .status(500)
      .json({ message: "가계부 목록을 불러오던 중 문제가 발생하였습니다." });
  }
}

// 달력용 가계부 목록 불러오기
async function getCalendarAccountBooks(req, res) {
  const { currentDate } = req.query;
  try {
    const result = await accountBookModel.getCalendarAccountBooks(
      req.user.id,
      currentDate,
      req.query.timeZone,
    );

    return res.status(200).json(result);
  } catch (error) {
    console.error("달력 가계부 목록 오류:", error);
    return res.status(500).json({
      message: "달력 가계부 목록을 불러오던 중 문제가 발생하였습니다.",
    });
  }
}

// 가계부 항목 추가
async function addAccountBookItem(req, res) {
  const {
    type,
    occurredAt,
    categoryId,
    assetId,
    content,
    amount,
    hasTime = true,
  } = req.body;
  const validationError = validateRecord(content, amount);
  if (validationError)
    return res.status(400).json({ message: validationError });
  try {
    await accountBookModel.addAccountBookItem(
      req.user.id,
      assetId,
      type,
      occurredAt,
      categoryId,
      content.trim(),
      amount,
      hasTime,
    );

    return res.status(200).json({ message: "가계부 항목이 추가되었습니다." });
  } catch (error) {
    console.error("가계부 항목 등록 오류:", error);
    return res
      .status(500)
      .json({ message: "가계부 항목 등록 중 문제가 발생하였습니다." });
  }
}

// 가계부 항목 수정
async function updateAccountBookItem(req, res) {
  const {
    itemId,
    type,
    occurredAt,
    categoryId,
    content,
    amount,
    hasTime = true,
    expected,
  } = req.body;
  const validationError = validateRecord(content, amount);
  if (validationError)
    return res.status(400).json({ message: validationError });
  if (!expected || typeof expected !== "object" || Array.isArray(expected)) {
    return res
      .status(400)
      .json({ message: "페이지를 새로고침한 뒤 거래를 다시 수정해 주세요." });
  }
  try {
    await accountBookModel.updateAccountBookItem(
      itemId,
      type,
      occurredAt,
      categoryId,
      content.trim(),
      amount,
      hasTime,
      req.user.id,
      expected,
    );

    return res.status(200).json({ message: "가계부 항목이 수정되었습니다." });
  } catch (error) {
    if (error.status === 409)
      return res.status(409).json({ message: error.message });
    console.error("가계부 수정 변경 오류:", error);
    return res
      .status(500)
      .json({ message: "가계부 항목 수정 중 문제가 발생하였습니다." });
  }
}

// 가계부 항목 삭제
async function deleteAccountBookItem(req, res) {
  const { itemId } = req.body;

  try {
    await accountBookModel.deleteAccountBookItem(itemId, req.user.id);
    return res.status(200).json({ message: "가계부 항목이 삭제되었습니다." });
  } catch (error) {
    console.error("가계부 항목 삭제 오류", error);
    return res
      .status(500)
      .json({ message: "가계부 항목 삭제 중 서버에서 문제가 발생하였습니다." });
  }
}

module.exports = {
  getDashboardAccountBooks,
  getCalendarAccountBooks,
  addAccountBookItem,
  updateAccountBookItem,
  deleteAccountBookItem,
};
