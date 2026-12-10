const resolveBoardImages = require("../util/boardInlineImages");
const { BoardImageError } = resolveBoardImages;
const { cleanBoardImageFiles } = require("../util/boardImageStorage");
const freeModel = require("../model/freeModel");

// 자유게시판 게시글 목록 불러오기
async function getFreeBoardList(req, res) {
  try {
    const result = await freeModel.getFreeBoardList(req.query);
    return res.status(200).json(result);
  } catch (error) {
    console.error("자유게시판 목록 오류:", error);
    return res.status(500).json({
      message: "자유게시판 목록을 불러오던 중 문제가 발생하였습니다.",
    });
  }
}

// 자유게시판 게시글 등록
async function addFree(req, res) {
  const { title, content } = req.body;
  const images = req.files;

  try {
    const result = await freeModel.addFreePostWithImages({
      userId: req.user.id,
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

    return res.status(200).json({ freeId: result });
  } catch (error) {
    await cleanBoardImageFiles([], images);
    if (error instanceof BoardImageError)
      return res.status(400).json({ message: error.message });
    console.error("자유게시판 게시글 등록 오류:", error);
    return res.status(500).json({
      message: "자유게시판 게시글 등록 중 문제가 발생하였습니다.",
    });
  }
}

async function requireFreeAuthor(req, res, next) {
  try {
    if (!(await freeModel.isFreePostAuthor(req.params.id, req.user.id))) {
      return res
        .status(403)
        .json({ message: "게시글 작성자만 수정할 수 있어요." });
    }
    return next();
  } catch (error) {
    return next(error);
  }
}

// 자유게시판 게시글 수정
async function updateFree(req, res) {
  const freeId = req.params.id;
  const { title, content } = req.body;
  const newImages = req.files || [];
  let serverImages = req.body.serverImages || [];

  if (typeof serverImages === "string") {
    serverImages = [serverImages];
  }

  try {
    const updated = await freeModel.updateFreePostWithImages({
      freeId,
      userId: req.user.id,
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
      .json({ message: "자유게시판 게시글이 수정되었습니다." });
  } catch (error) {
    await cleanBoardImageFiles([], newImages);
    if (error instanceof BoardImageError)
      return res.status(400).json({ message: error.message });
    console.error("자유게시판 게시글 수정 오류:", error);
    return res.status(500).json({
      message: "자유게시판 게시글 수정 중 문제가 발생하였습니다.",
    });
  }
}

// 자유게시판 게시글 삭제
async function deleteFreePost(req, res) {
  const freeId = req.params.id;
  try {
    const outcome = await freeModel.deleteFreePost(freeId, req.user.id);
    if (outcome === "missing")
      return res.status(404).json({ message: "게시글을 찾을 수 없어요." });
    if (outcome === "forbidden")
      return res
        .status(403)
        .json({ message: "게시글을 삭제할 권한이 없어요." });
    return res
      .status(200)
      .json({ message: "자유게시판 게시글이 삭제되었습니다." });
  } catch (error) {
    console.error("자유게시판 게시글 삭제 오류", error);
    return res.status(500).json({
      message: "자유게시판 게시글 삭제 중 서버에서 문제가 발생하였습니다.",
    });
  }
}

module.exports = {
  getFreeBoardList,
  addFree,
  requireFreeAuthor,
  updateFree,
  deleteFreePost,
};
