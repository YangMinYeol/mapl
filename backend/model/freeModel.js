const db = require("../db");
const getBoardList = require("./boardList");
const {
  withBoardTransaction,
  readBoardImages,
  insertBoardImages,
  syncBoardImages,
  cleanBoardImageFiles,
} = require("../util/boardImageStorage");

function mapFreeRow(row) {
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
    viewCount: row.view_count,
  };
}

// 자유게시판 목록 가져오기
async function getFreeBoardList(query) {
  return getBoardList("free", query, mapFreeRow);
}

// 자유게시판 게시글 등록
async function addFreePostWithImages({
  userId,
  title,
  content,
  contentFormat = "plain",
  images,
}) {
  return withBoardTransaction(async (client) => {
    const insertFreeQuery = `
      INSERT INTO free (user_id, title, content, content_format)
      VALUES ($1, $2, $3, $4)
      RETURNING id
    `;
    const freeResult = await client.query(insertFreeQuery, [
      userId,
      title,
      content,
      contentFormat,
    ]);
    const freeId = freeResult.rows[0].id;

    await insertBoardImages(client, "free", freeId, images);

    return freeId;
  });
}

async function isFreePostAuthor(freeId, userId) {
  const { rows } = await db.query(
    "SELECT 1 FROM free WHERE id = $1 AND user_id = $2",
    [freeId, userId],
  );
  return rows.length > 0;
}

async function updateFreePostWithImages({
  freeId,
  userId,
  title,
  content,
  contentFormat = "plain",
  serverImages,
  newImages,
}) {
  const removed = await withBoardTransaction(async (client) => {
    // 게시글 수정
    const updateFreeQuery = `
      UPDATE free
      SET title = $2, content = $3, content_format = $4
      WHERE id = $5 AND user_id = $1
      RETURNING id
    `;
    const updated = await client.query(updateFreeQuery, [
      userId,
      title,
      content,
      contentFormat,
      freeId,
    ]);
    if (!updated.rows.length) return null;

    return syncBoardImages(client, "free", freeId, serverImages, newImages);
  });
  if (!removed) return false;
  await cleanBoardImageFiles(removed);
  return true;
}

// 자유게시판 게시글 삭제
async function deleteFreePost(freeId, userId) {
  const outcome = await withBoardTransaction(async (client) => {
    const {
      rows: [post],
    } = await client.query(
      `SELECT (user_id IS NOT DISTINCT FROM $2 OR EXISTS (
         SELECT 1 FROM users WHERE id = $2 AND role = 'admin'
       )) AS "canDelete"
       FROM free WHERE id = $1 FOR UPDATE`,
      [freeId, userId],
    );
    if (!post?.canDelete) return { status: post ? "forbidden" : "missing" };

    const urls = await readBoardImages(client, "free", freeId);
    await client.query("DELETE FROM free WHERE id = $1", [freeId]);
    return { status: "deleted", urls };
  });

  if (outcome.urls) await cleanBoardImageFiles(outcome.urls);
  return outcome.status;
}

module.exports = {
  getFreeBoardList,
  isFreePostAuthor,
  addFreePostWithImages,
  updateFreePostWithImages,
  deleteFreePost,
};
