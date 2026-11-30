const express = require("express");
const freeController = require("../controller/freeController");
const freeComments = require("../controller/boardCommentController").free;
const verifyToken = require("../middleware/authMiddleware");
const { uploadBoardImages } = require("../middleware/multer");

const router = express.Router();

// 자유게시판 목록
router.get("/", freeController.getFreeBoardList);
router.get("/:id/comments", verifyToken.optional, freeComments.list);
router.post("/:id/comments", verifyToken, freeComments.create);
router.patch("/:id/comments/:commentId", verifyToken, freeComments.update);
router.delete("/:id/comments/:commentId", verifyToken, freeComments.remove);

// 자유게시판 게시글 등록
router.post(
  "/",
  verifyToken,
  uploadBoardImages,
  freeController.addFree
);

// 자유게시판 게시글 삭제
router.delete("/:id", verifyToken, freeController.deleteFreePost);

// 자유게시판 게시글 수정
router.put(
  "/:id",
  verifyToken,
  freeController.requireFreeAuthor,
  uploadBoardImages,
  freeController.updateFree
);

router.post("/:id/views", require("./postViews").free);

module.exports = router;
