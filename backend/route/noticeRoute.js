const db = require("../db");
const express = require("express");
const noticeController = require("../controller/noticeController");
const verifyToken = require("../middleware/authMiddleware");
const requireAdmin = require("../middleware/requireAdmin");
const { uploadBoardImages } = require("../middleware/multer");

const router = express.Router();

// 공지사항 목록
router.get("/", noticeController.getNoticeBoardList);
router.post("/:id/views", require("./postViews").notice);

// 공지사항 게시글 등록
router.post(
  "/",
  verifyToken,
  requireAdmin,
  uploadBoardImages,
  noticeController.addNotice,
);

// 공지사항 게시글 삭제
router.delete("/:id", verifyToken, requireAdmin, noticeController.deleteNotice);

// 공지사항 게시글 수정
router.put(
  "/:id",
  verifyToken,
  requireAdmin,
  uploadBoardImages,
  noticeController.updateNotice,
);

router.patch("/:id/pin", verifyToken, requireAdmin, async (req, res, next) => {
  const { pinned } = req.body ?? {};
  if (
    typeof pinned !== "boolean" ||
    !/^\d{1,10}$/.test(req.params.id) ||
    Number(req.params.id) > 2147483647
  ) {
    return res.sendStatus(400);
  }
  try {
    const result = await db.query(
      "UPDATE notice SET is_pinned = $2 WHERE id = $1",
      [req.params.id, pinned],
    );
    return res.sendStatus(result.rowCount ? 204 : 404);
  } catch (error) {
    if (error.code === "42703") {
      return res.status(503).json({
        message: "공지 고정 기능을 사용하려면 게시판 DB 업데이트가 필요해요.",
      });
    }
    next(error);
  }
});

module.exports = router;
