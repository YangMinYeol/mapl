const getBoardList = require("./boardList");
const {
  withBoardTransaction,
  readBoardImages,
  insertBoardImages,
  syncBoardImages,
  cleanBoardImageFiles,
} = require("../util/boardImageStorage");

function mapNoticeRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    isAdmin: Boolean(row.is_admin),
    title: row.title,
    content: row.content,
    contentFormat: row.content_format,
    createdAt: row.created_at,
    images: row.image_paths || [],
    pinned: row.is_pinned,
    viewCount: row.view_count,
  };
}

// 공지사항 목록 가져오기
async function getNoticeBoardList(query) {
  return getBoardList("notice", query, mapNoticeRow);
}

// 공지사항 게시글 등록
async function addNoticeWithImages({
  userId,
  title,
  content,
  contentFormat = "plain",
  pinned,
  images,
}) {
  return withBoardTransaction(async (client) => {
    const noticeResult =
      pinned === undefined
        ? await client.query(
            "INSERT INTO notice (user_id, title, content, content_format) VALUES ($1, $2, $3, $4) RETURNING id",
            [userId, title, content, contentFormat],
          )
        : await client.query(
            "INSERT INTO notice (user_id, title, content, is_pinned, content_format) VALUES ($1, $2, $3, $4, $5) RETURNING id",
            [userId, title, content, pinned, contentFormat],
          );
    const noticeId = noticeResult.rows[0].id;

    await insertBoardImages(client, "notice", noticeId, images);

    return noticeId;
  });
}

async function updateNoticeWithImages({
  noticeId,
  title,
  content,
  contentFormat = "plain",
  pinned,
  serverImages,
  newImages,
}) {
  const removed = await withBoardTransaction(async (client) => {
    const post = await client.query(
      "SELECT id FROM notice WHERE id = $1 FOR UPDATE",
      [noticeId],
    );
    if (!post.rows.length) return null;

    // 게시글 수정
    if (pinned === undefined) {
      await client.query(
        "UPDATE notice SET title = $2, content = $3, content_format = $4 WHERE id = $1",
        [noticeId, title, content, contentFormat],
      );
    } else {
      await client.query(
        "UPDATE notice SET title = $2, content = $3, is_pinned = $4, content_format = $5 WHERE id = $1",
        [noticeId, title, content, pinned, contentFormat],
      );
    }

    return syncBoardImages(client, "notice", noticeId, serverImages, newImages);
  });
  if (!removed) return false;
  await cleanBoardImageFiles(removed);
  return true;
}

// 공지사항 게시글 삭제
async function deleteNotice(noticeId) {
  const imageUrls = await withBoardTransaction(async (client) => {
    await client.query("SELECT id FROM notice WHERE id = $1 FOR UPDATE", [
      noticeId,
    ]);

    const urls = await readBoardImages(client, "notice", noticeId);

    // DB에서 게시글 삭제 (CASCADE로 이미지도 삭제)
    const deleteQuery = `DELETE FROM notice WHERE id = $1`;
    await client.query(deleteQuery, [noticeId]);

    return urls;
  });
  await cleanBoardImageFiles(imageUrls);
}

module.exports = {
  getNoticeBoardList,
  addNoticeWithImages,
  updateNoticeWithImages,
  deleteNotice,
};
