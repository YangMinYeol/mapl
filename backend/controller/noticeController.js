const resolveBoardImages = require("../util/boardInlineImages");
const { BoardImageError } = resolveBoardImages;
const { cleanBoardImageFiles } = require("../util/boardImageStorage");
const noticeModel = require("../model/noticeModel");

function parsePinned(value) {
  if (value === undefined) return undefined;
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return null;
}

// 공지사항 게시글 목록 불러오기
async function getNoticeBoardList(req, res) {
  try {
    const result = await noticeModel.getNoticeBoardList(req.query);
    return res.status(200).json(result);
  } catch (error) {
    console.error("공지사항 목록 오류:", error);
    return res.status(500).json({
      message: "공지사항 목록을 불러오던 중 문제가 발생하였습니다.",
    });
  }
}

// 공지사항 게시글 등록
async function addNotice(req, res) {
  const { title, content } = req.body;
  const pinned = parsePinned(req.body.pinned);
  const images = req.files;

  try {
    if (pinned === null)
      throw new BoardImageError("공지 고정 값을 확인해 주세요.");
    const result = await noticeModel.addNoticeWithImages({
      userId: req.user.id,
      title,
      content: resolveBoardImages(
        content,
        req.body.inlineImageIds,
        images || [],
      ),
      contentFormat:
        req.body.contentFormat === "markdown" ? "markdown" : "plain",
      pinned,
      images,
    });

    return res.status(200).json({ noticeId: result });
  } catch (error) {
    await cleanBoardImageFiles([], images);
    if (error instanceof BoardImageError)
      return res.status(400).json({ message: error.message });
    console.error("공지사항 게시글 등록 오류:", error);
    return res.status(500).json({
      message: "공지사항 게시글 등록 중 문제가 발생하였습니다.",
    });
  }
}

// 공지사항 게시글 수정
async function updateNotice(req, res) {
  const noticeId = req.params.id;
  const { title, content } = req.body;
  const pinned = parsePinned(req.body.pinned);
  const newImages = req.files || [];
  let serverImages = req.body.serverImages || [];

  if (typeof serverImages === "string") {
    serverImages = [serverImages];
  }

  try {
    if (pinned === null)
      throw new BoardImageError("공지 고정 값을 확인해 주세요.");
    const updated = await noticeModel.updateNoticeWithImages({
      noticeId,
      title,
      content: resolveBoardImages(content, req.body.inlineImageIds, newImages),
      contentFormat:
        req.body.contentFormat === "markdown" ? "markdown" : "plain",
      pinned,
      serverImages,
      newImages,
    });
    if (!updated) {
      await cleanBoardImageFiles([], newImages);
      return res.status(404).json({ message: "게시글을 찾을 수 없어요." });
    }

    return res
      .status(200)
      .json({ message: "공지사항 게시글이 수정되었습니다." });
  } catch (error) {
    await cleanBoardImageFiles([], newImages);
    if (error instanceof BoardImageError)
      return res.status(400).json({ message: error.message });
    console.error("공지사항 게시글 수정 오류:", error);
    return res.status(500).json({
      message: "공지사항 게시글 수정 중 문제가 발생하였습니다.",
    });
  }
}

// 공지사항 게시글 삭제
async function deleteNotice(req, res) {
  const noticeId = req.params.id;
  try {
    await noticeModel.deleteNotice(noticeId);
    return res
      .status(200)
      .json({ message: "공지사항 게시글이 삭제되었습니다." });
  } catch (error) {
    console.error("공지사항 게시글 삭제 오류", error);
    return res.status(500).json({
      message: "공지사항 게시글 삭제 중 서버에서 문제가 발생하였습니다.",
    });
  }
}

module.exports = {
  getNoticeBoardList,
  addNotice,
  updateNotice,
  deleteNotice,
};
