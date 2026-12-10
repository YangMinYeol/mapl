const models = require("../model/boardCommentModel");

const MAX_COMMENT_LENGTH = 500;

function isValidId(id) {
  return /^\d{1,10}$/.test(id) && Number(id) > 0 && Number(id) <= 2147483647;
}

function commentAction(handler, { write = false } = {}) {
  return async (req, res) => {
    const { id, commentId } = req.params;
    if (!isValidId(id) || (commentId !== undefined && !isValidId(commentId))) {
      return res
        .status(400)
        .json({ message: "게시글 또는 댓글 번호가 올바르지 않아요." });
    }
    const content =
      typeof req.body?.content === "string" ? req.body.content.trim() : "";
    const isPrivate = req.body?.isPrivate;
    if (write && isPrivate !== undefined && typeof isPrivate !== "boolean") {
      return res
        .status(400)
        .json({ message: "댓글 공개 범위를 확인해 주세요." });
    }
    if (
      write &&
      (!content ||
        content.length > MAX_COMMENT_LENGTH ||
        content.includes("\0"))
    ) {
      return res
        .status(400)
        .json({ message: "댓글을 1~500자로 입력해 주세요." });
    }
    try {
      return await handler({
        id,
        commentId,
        userId: req.user?.id ?? null,
        content,
        isPrivate,
        res,
      });
    } catch (error) {
      if (error.code === "23503") {
        return res
          .status(404)
          .json({ message: "게시글 또는 작성자 정보를 찾을 수 없어요." });
      }
      if (error.code === "42P01") {
        return res.status(503).json({
          message: "댓글 기능을 사용하려면 서버의 DB 업데이트가 필요해요.",
        });
      }
      console.error("자유게시판 댓글 처리 오류:", error);
      return res
        .status(500)
        .json({ message: "댓글을 처리하지 못했어요. 다시 시도해 주세요." });
    }
  };
}

function forBoard(board) {
  const comments = models[board];

  async function missingOrForbidden(res, id, commentId, userId) {
    if (await comments.exists(id, commentId, userId)) {
      return res
        .status(403)
        .json({ message: "이 댓글을 변경할 권한이 없어요." });
    }
    return res.status(404).json({ message: "댓글을 찾을 수 없어요." });
  }

  const list = commentAction(async ({ id, userId, res }) => {
    res.set("Cache-Control", "private, no-store");
    const result = await comments.list(id, userId);
    if (result === null)
      return res.status(404).json({ message: "게시글을 찾을 수 없어요." });
    return res.json(result);
  });

  const create = commentAction(
    async ({ id, userId, content, isPrivate, res }) => {
      const comment = await comments.add(id, userId, content, isPrivate);
      if (!comment) {
        if (await comments.postExists(id))
          return res
            .status(403)
            .json({ message: "이 글에 댓글을 작성할 권한이 없어요." });
        return res.status(404).json({ message: "게시글을 찾을 수 없어요." });
      }
      return res.status(201).json(comment);
    },
    { write: true },
  );

  const update = commentAction(
    async ({ id, commentId, userId, content, isPrivate, res }) => {
      const comment = await comments.update(
        id,
        commentId,
        userId,
        content,
        isPrivate,
      );
      if (!comment) return missingOrForbidden(res, id, commentId, userId);
      return res.json(comment);
    },
    { write: true },
  );

  const remove = commentAction(async ({ id, commentId, userId, res }) => {
    if (!(await comments.remove(id, commentId, userId))) {
      return missingOrForbidden(res, id, commentId, userId);
    }
    return res.sendStatus(204);
  });

  return { list, create, update, remove };
}

module.exports = { free: forBoard("free"), report: forBoard("report") };
