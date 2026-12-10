const express = require("express");
const reportController = require("../controller/reportController");
const reportComments = require("../controller/boardCommentController").report;
const verifyToken = require("../middleware/authMiddleware");
const requireAdmin = require("../middleware/requireAdmin");
const { uploadBoardImages } = require("../middleware/multer");

const router = express.Router();

// 오류 보고 게시글 목록
router.get("/", reportController.getReportBoardList);
router.get("/:id/comments", verifyToken.optional, reportComments.list);
router.post("/:id/comments", verifyToken, reportComments.create);
router.patch("/:id/comments/:commentId", verifyToken, reportComments.update);
router.delete("/:id/comments/:commentId", verifyToken, reportComments.remove);

// 오류 보고 게시글 등록
router.post("/", verifyToken, uploadBoardImages, reportController.addReport);

// 오류 보고 게시글 삭제
router.delete(
  "/:id",
  verifyToken,
  reportController.requireReportDeleteAccess,
  reportController.deleteReport,
);

// 오류 보고 게시글 수정 추가
router.put(
  "/:id",
  verifyToken,
  reportController.requireReportAuthor,
  uploadBoardImages,
  reportController.updateReport,
);

// 진행 상태 변경
router.patch(
  "/:id/status",
  verifyToken,
  requireAdmin,
  reportController.updateStatus,
);

module.exports = router;
