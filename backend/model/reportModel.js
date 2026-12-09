const db = require("../db");
const getBoardList = require("./boardList");
const {
  withBoardTransaction,
  readBoardImages,
  insertBoardImages,
  syncBoardImages,
  cleanBoardImageFiles,
} = require("../util/boardImageStorage");

function mapReportRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    isAdmin: Boolean(row.is_admin),
    title: row.title,
    content: row.content,
    contentFormat: row.content_format,
    type: row.type,
    status: row.status,
    createdAt: row.created_at,
    images: row.image_paths || [],
  };
}

async function getReportBoardList(query) {
  return getBoardList("report", query, mapReportRow);
}

// 오류 보고 게시글 등록
async function addReportWithImages({
  userId,
  type,
  title,
  content,
  contentFormat = "plain",
  images,
}) {
  return withBoardTransaction(async (client) => {
    const insertReportQuery = `
      INSERT INTO report (user_id, type, title, content, content_format)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id
    `;
    const reportResult = await client.query(insertReportQuery, [
      userId,
      type,
      title,
      content,
      contentFormat,
    ]);
    const reportId = reportResult.rows[0].id;

    await insertBoardImages(client, "report", reportId, images);

    return reportId;
  });
}

// 게시글 수정
async function updateReportWithImages({
  reportId,
  type,
  title,
  content,
  contentFormat = "plain",
  serverImages,
  newImages,
}) {
  const removed = await withBoardTransaction(async (client) => {
    const post = await client.query(
      "SELECT id FROM report WHERE id = $1 FOR UPDATE",
      [reportId],
    );
    if (!post.rows.length) return null;

    // 게시글 수정
    const updateReportQuery = `
      UPDATE report
      SET type = $1, title = $2, content = $3, content_format = $4
      WHERE id = $5
    `;
    await client.query(updateReportQuery, [
      type,
      title,
      content,
      contentFormat,
      reportId,
    ]);

    return syncBoardImages(client, "report", reportId, serverImages, newImages);
  });
  if (!removed) return false;
  await cleanBoardImageFiles(removed);
  return true;
}

async function deleteReport(reportId) {
  const imageUrls = await withBoardTransaction(async (client) => {
    await client.query("SELECT id FROM report WHERE id = $1 FOR UPDATE", [
      reportId,
    ]);

    const urls = await readBoardImages(client, "report", reportId);

    // DB에서 게시글 삭제 (CASCADE로 이미지도 삭제)
    const deleteQuery = `DELETE FROM report WHERE id = $1`;
    await client.query(deleteQuery, [reportId]);

    return urls;
  });
  await cleanBoardImageFiles(imageUrls);
}

// 진행 상태 변경
async function updateStatus(id, status) {
  const query = `
    UPDATE report
    SET status = $1
    WHERE id = $2
  `;
  return db.query(query, [status, id]);
}

module.exports = {
  getReportBoardList,
  addReportWithImages,
  deleteReport,
  updateReportWithImages,
  updateStatus,
};
