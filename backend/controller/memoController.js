const memoModel = require("../model/memoModel");

function memoFailure(res, error, fallback) {
  if ([400, 404, 409].includes(error.status))
    return res.status(error.status).json({ message: error.message });
  console.error(fallback, error);
  return res.status(500).json({ message: fallback });
}

// 메모 목록 불러오기
async function getMemos(req, res) {
  const { selectedDate } = req.query;
  try {
    const result = await memoModel.getMemos(req.user.id, selectedDate);

    return res.status(200).json(result);
  } catch (error) {
    console.error("메모 목록 오류:", error);
    return res
      .status(500)
      .json({ message: "메모 목록을 불러오던 중 문제가 발생하였습니다." });
  }
}

// 달력 메모 불러오기
async function getCalendarMemos(req, res) {
  const { currentDate } = req.query;
  try {
    const result = await memoModel.getCalendarMemos(req.user.id, currentDate);

    return res.status(200).json(result);
  } catch (error) {
    console.error("달력 메모 목록 오류:", error);
    return res
      .status(500)
      .json({ message: "달력 메모 목록을 불러오던 중 문제가 발생하였습니다." });
  }
}

// 메모 추가
async function addMemo(req, res) {
  const memos = req.body;

  try {
    await memoModel.addMemo(memos, req.user.id);

    return res.status(200).json({ message: "메모가 추가되었습니다." });
  } catch (error) {
    return memoFailure(res, error, "메모를 추가하지 못했어요.");
  }
}

// 메모 수정
async function updateMemo(req, res) {
  const memo = req.body;

  try {
    await memoModel.updateMemo(memo, req.user.id);

    return res.status(200).json({ message: "메모가 수정되었습니다." });
  } catch (error) {
    return memoFailure(res, error, "메모를 수정하지 못했어요.");
  }
}

// 메모 삭제
async function deleteMemo(req, res) {
  const { memoId } = req.body;

  try {
    await memoModel.deleteMemo(memoId, req.user.id);
    return res.status(200).json({ message: "메모가 삭제되었습니다." });
  } catch (error) {
    return memoFailure(res, error, "메모를 삭제하지 못했어요.");
  }
}

// 링크 연결된 메모 일괄 삭제
async function deleteLinkedMemos(req, res) {
  const { linkId } = req.params;
  const { memoId } = req.body ?? {};
  try {
    await memoModel.deleteLinkedMemos(linkId, memoId, req.user.id);
    return res.status(200).json({ message: "메모가 삭제되었습니다." });
  } catch (error) {
    return memoFailure(res, error, "연결된 메모를 삭제하지 못했어요.");
  }
}

// 메모 완료 상태 변경
async function setMemoCompletion(req, res) {
  const { memoId, completed } = req.body ?? {};
  if (memoId != null && completed === undefined) {
    return res.status(400).json({
      message: "페이지를 새로고침한 뒤 메모 완료 상태를 다시 변경해 주세요.",
    });
  }
  try {
    await memoModel.setMemoCompletion(memoId, completed, req.user.id);
    return res.status(200).json({ message: "메모 상태가 변경되었습니다." });
  } catch (error) {
    return memoFailure(res, error, "메모 완료 상태를 바꾸지 못했어요.");
  }
}

// 링크 연결된 메모 상태 일괄 변경
async function setLinkedMemosCompletion(req, res) {
  const { linkId, memoId, completed } = req.body ?? {};
  try {
    await memoModel.setLinkedMemosCompletion(
      linkId,
      memoId,
      completed,
      req.user.id,
    );
    return res.status(200).json({ message: "메모 상태가 변경되었습니다." });
  } catch (error) {
    return memoFailure(
      res,
      error,
      "연결된 메모의 완료 상태를 바꾸지 못했어요.",
    );
  }
}

// 메모 미루기
async function postponeMemo(req, res) {
  const { memoId, startDate, endDate, expectedStartDate, expectedEndDate } =
    req.body ?? {};
  if (
    memoId != null &&
    expectedStartDate === undefined &&
    expectedEndDate === undefined
  ) {
    return res
      .status(400)
      .json({ message: "페이지를 새로고침한 뒤 메모를 다시 미뤄 주세요." });
  }
  try {
    await memoModel.postponeMemo(
      {
        memoId,
        startDate,
        endDate,
        expectedStartDate,
        expectedEndDate,
      },
      req.user.id,
    );
    return res.status(200).json({ message: "메모가 미루어졌습니다." });
  } catch (error) {
    return memoFailure(
      res,
      error,
      "메모를 미루지 못했어요. 다시 시도해 주세요.",
    );
  }
}

// 링크되어있는 메모 목록 불러오기
async function getLinkedMemos(req, res) {
  const { linkId } = req.params;
  try {
    const result = await memoModel.getLinkedMemos(linkId, req.user.id);
    return res.status(200).json(result);
  } catch (error) {
    return memoFailure(res, error, "연결된 메모를 불러오지 못했어요.");
  }
}

// 링크되어있는 메모 링크 해제
async function unlinkMemo(req, res) {
  const { memoId, linkId } = req.body ?? {};
  try {
    const result = await memoModel.unlinkMemo(memoId, linkId, req.user.id);
    return res.status(200).json(result);
  } catch (error) {
    return memoFailure(res, error, "연결을 해제하지 못했어요.");
  }
}

module.exports = {
  getMemos,
  getCalendarMemos,
  addMemo,
  updateMemo,
  deleteMemo,
  deleteLinkedMemos,
  setMemoCompletion,
  setLinkedMemosCompletion,
  postponeMemo,
  getLinkedMemos,
  unlinkMemo,
};
