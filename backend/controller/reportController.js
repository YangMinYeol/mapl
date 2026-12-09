const resolveBoardImages = require("../util/boardInlineImages");
const { BoardImageError } = resolveBoardImages;
const { cleanBoardImageFiles } = require("../util/boardImageStorage");
const reportModel = require("../model/reportModel");
const db = require("../db");
const reportStatuses = new Set(["open", "in_progress", "closed", "no_plan"]);

function requireReportAccess({ allowAdmin = false } = {}) {
  return async (req, res, next) => {
    const { id } = req.params;
    if (!/^\d{1,10}$/.test(id) || Number(id) < 1 || Number(id) > 2147483647) {
      return res
        .status(400)
        .json({ message: "게시글 번호가 올바르지 않아요." });
    }
    try {
      const {
        rows: [post],
      } = await db.query(
        "SELECT p.user_id = u.id AS author, u.role FROM report p LEFT JOIN users u ON u.id = $2 WHERE p.id = $1",
        [id, req.user.id],
      );
      if (!post)
        return res.status(404).json({ message: "게시글을 찾을 수 없어요." });
      if (!post.author && !(allowAdmin && post.role === "admin")) {
        return res
          .status(403)
          .json({ message: "게시글을 변경할 권한이 없어요." });
      }
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

// 오류 보고 게시글 목록 불러오기
async function getReportBoardList(req, res) {
  try {
    const result = await reportModel.getReportBoardList(req.query);
    return res.status(200).json(result);
  } catch (error) {
    console.error("오류 보고 게시글 목록 오류:", error);
    return res.status(500).json({
      message: "오류 보고 게시글 목록을 불러오던 중 문제가 발생하였습니다.",
    });
  }
}

// 오류 보고 게시글 등록
async function addReport(req, res) {
  const { type, title, content } = req.body;
  const images = req.files;

  try {
    const result = await reportModel.addReportWithImages({
      userId: req.user.id,
      type,
      title,
      content: resolveBoardImages(
        content,
        req.body.inlineImageIds,
        images || [],
      ),
      contentFormat:
        req.body.contentFormat === "markdown" ? "markdown" : "plain",
      images,
    });

    return res.status(200).json({ reportId: result });
  } catch (error) {
    await cleanBoardImageFiles([], images);
    if (error instanceof BoardImageError)
      return res.status(400).json({ message: error.message });
    console.error("오류 보고 게시글 등록 오류:", error);
    return res.status(500).json({
      message: "오류 보고 게시글 등록 중 문제가 발생하였습니다.",
    });
  }
}

// 오류 보고 게시글 삭제
async function deleteReport(req, res) {
  const reportId = req.params.id;
  try {
    await reportModel.deleteReport(reportId);
    return res
      .status(200)
      .json({ message: "오류 보고 게시글이 삭제되었습니다." });
  } catch (error) {
    console.error("오류 보고 게시글 삭제 오류", error);
    return res.status(500).json({
      message: "오류 보고 게시글 삭제 중 서버에서 문제가 발생하였습니다.",
    });
  }
}

// 오류 보고 게시글 수정
async function updateReport(req, res) {
  const reportId = req.params.id;
  const { type, title, content } = req.body;
  const newImages = req.files || [];
  let serverImages = req.body.serverImages || [];

  if (typeof serverImages === "string") {
    serverImages = [serverImages];
  }

  try {
    const updated = await reportModel.updateReportWithImages({
      reportId,
      type,
      title,
      content: resolveBoardImages(content, req.body.inlineImageIds, newImages),
      contentFormat:
        req.body.contentFormat === "markdown" ? "markdown" : "plain",
      serverImages,
      newImages,
    });
    if (!updated) {
      await cleanBoardImageFiles([], newImages);
      return res.status(404).json({ message: "게시글을 찾을 수 없어요." });
    }

    return res
      .status(200)
      .json({ message: "오류 보고 게시글이 수정되었습니다." });
  } catch (error) {
    await cleanBoardImageFiles([], newImages);
    if (error instanceof BoardImageError)
      return res.status(400).json({ message: error.message });
    console.error("오류 보고 게시글 수정 오류:", error);
    return res.status(500).json({
      message: "오류 보고 게시글 수정 중 문제가 발생하였습니다.",
    });
  }
}

// 진행 상태 변경
async function updateStatus(req, res) {
  const { id } = req.params;
  const { status } = req.body ?? {};
  if (
    !/^\d{1,10}$/.test(id) ||
    Number(id) < 1 ||
    Number(id) > 2147483647 ||
    !reportStatuses.has(status)
  ) {
    return res
      .status(400)
      .json({ message: "게시글 번호와 진행 상태를 확인해 주세요." });
  }

  try {
    const result = await reportModel.updateStatus(id, status);
    if (!result.rowCount)
      return res.status(404).json({ message: "게시글을 찾을 수 없어요." });
    return res.json({ message: "진행상태가 변경되었습니다." });
  } catch (error) {
    console.error("진행상태 변경 중 오류:", error);
    res.status(500).json({ message: "진행상태 변경 중 오류 발생" });
  }
}

module.exports = {
  getReportBoardList,
  requireReportAuthor: requireReportAccess(),
  requireReportDeleteAccess: requireReportAccess({ allowAdmin: true }),
  addReport,
  deleteReport,
  updateReport,
  updateStatus,
};
