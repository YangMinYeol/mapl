const db = require("../db");
const { cloudinary } = require("../middleware/multer");
const { BoardImageError } = require("./boardInlineImages");

async function withBoardTransaction(work) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch((rollbackError) => {
      console.error("게시판 트랜잭션 롤백 실패:", rollbackError);
    });
    throw error;
  } finally {
    client.release();
  }
}

async function readBoardImages(client, board, postId) {
  const { rows } = await client.query(
    `SELECT url FROM ${board}_image WHERE ${board}_id = $1`,
    [postId],
  );
  return rows.map(({ url }) => url);
}

async function insertBoardImages(client, board, postId, uploads = []) {
  if (!uploads.length) return;
  const urls = uploads.map(({ path }) => path);
  await client.query(
    `INSERT INTO ${board}_image (${board}_id, url)
     VALUES ${urls.map((_, index) => `($1, $${index + 2})`).join(", ")}`,
    [postId, ...urls],
  );
}

async function syncBoardImages(client, board, postId, retained, uploads) {
  const existing = new Set(await readBoardImages(client, board, postId));
  if (!Array.isArray(retained) || retained.some((url) => !existing.has(url))) {
    throw new BoardImageError("첨부 상태가 바뀌었어요. 글을 다시 열어 주세요.");
  }
  const kept = new Set(retained);
  if (kept.size + uploads.length > 6)
    throw new BoardImageError("이미지는 최대 6장까지 첨부할 수 있어요.");
  const removed = [...existing].filter((url) => !kept.has(url));
  if (removed.length) {
    await client.query(
      `DELETE FROM ${board}_image WHERE ${board}_id = $1 AND url = ANY($2)`,
      [postId, removed],
    );
  }
  await insertBoardImages(client, board, postId, uploads);
  return removed;
}

function cloudinaryId(url) {
  try {
    const parsed = new URL(url);
    const match = parsed.pathname.match(
      /^\/([^/]+)\/image\/upload\/(?:v\d+\/)?(uploads\/[A-Za-z0-9_/-]+)\.[a-z0-9]+$/i,
    );
    return parsed.hostname === "res.cloudinary.com" &&
      match?.[1] === cloudinary.config().cloud_name
      ? match[2]
      : null;
  } catch {
    return null;
  }
}

// 글 저장·삭제 결과가 확정된 뒤 세 게시판 어디에서도 참조하지 않는 파일만 정리한다.
async function cleanBoardImageFiles(urls, uploadedFiles = []) {
  const candidates = new Map(urls.map((url) => [url, cloudinaryId(url)]));
  for (const file of uploadedFiles ?? []) {
    if (file.filename && file.path) candidates.set(file.path, file.filename);
  }
  for (const [url, publicId] of candidates) {
    if (!publicId) continue;
    try {
      const { rows } = await db.query(
        `SELECT 1 FROM notice_image WHERE url = $1
         UNION ALL SELECT 1 FROM free_image WHERE url = $1
         UNION ALL SELECT 1 FROM report_image WHERE url = $1 LIMIT 1`,
        [url],
      );
      if (!rows.length) await cloudinary.uploader.destroy(publicId);
    } catch (error) {
      console.error("게시판 이미지 정리 실패:", publicId, error);
    }
  }
}

module.exports = {
  withBoardTransaction,
  readBoardImages,
  insertBoardImages,
  syncBoardImages,
  cleanBoardImageFiles,
};
