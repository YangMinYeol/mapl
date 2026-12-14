const db = require("../db");
const PAGE_SIZE = 10;

const boards = {
  free: { table: "free", images: "free_image", foreignKey: "free_id" },
  notice: { table: "notice", images: "notice_image", foreignKey: "notice_id" },
  report: { table: "report", images: "report_image", foreignKey: "report_id" },
};

function mapBoardPost(board, row) {
  const post = {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    isAdmin: Boolean(row.is_admin),
    title: row.title,
    content: row.content,
    contentFormat: row.content_format,
    createdAt: row.created_at,
    images: row.image_paths || [],
  };
  if (board === "report")
    return { ...post, type: row.type, status: row.status };
  post.viewCount = row.view_count;
  if (board === "notice") post.pinned = row.is_pinned;
  return post;
}

// 첫 페이지의 인기글은 표시 칸만 차지하며 일반 목록의 정렬에서는 빠지지 않는다.
async function getBoardList(board, query) {
  const { table, images, foreignKey } = boards[board];
  const page = Math.min(
    1000000,
    Math.max(1, Number.parseInt(query.page, 10) || 1),
  );
  const search = String(query.q ?? "")
    .trim()
    .slice(0, 150);
  const isNotice = board === "notice";
  const isReport = board === "report";
  const isFree = board === "free";
  const showPopular = isFree && !search;
  // 고정·조회수 열이 없는 이전 DB에서도 목록을 읽을 수 있도록 행의 JSON에서 값을 꺼낸다.
  const extraColumns = {
    notice:
      ", COALESCE((to_jsonb(p)->>'is_pinned')::boolean, false) AS is_pinned, (to_jsonb(p)->>'view_count')::integer AS view_count",
    free: ", COALESCE((to_jsonb(p)->>'view_count')::integer, 0) AS view_count",
    report: ", p.type, p.status",
  };
  const latest = "created_at DESC NULLS LAST, id DESC";
  const dateOrder =
    query.sort === "old" ? "created_at ASC NULLS LAST, id ASC" : latest;
  const order = isNotice
    ? `is_pinned DESC, CASE WHEN is_pinned THEN created_at END DESC NULLS LAST, CASE WHEN is_pinned THEN id END DESC, ${dateOrder}`
    : isFree && query.sort === "popular"
      ? `view_count DESC, ${latest}`
      : dateOrder;
  const filters = isReport
    ? "AND ($3 = '' OR p.type::text = $3) AND ($4 = '' OR p.status::text = $4)"
    : "";
  const values = [page, search];
  if (isReport)
    values.push(String(query.type ?? ""), String(query.status ?? ""));

  const result = await db.query(
    `
    WITH matching AS (
      SELECT p.id, p.user_id, p.title, p.content, p.created_at, p.content_format${extraColumns[board]} FROM ${table} p
      WHERE ($2 = '' OR strpos(lower(p.title), lower($2)) > 0 OR strpos(lower(p.content), lower($2)) > 0)
      ${filters}
    ), popular AS (
      ${
        showPopular
          ? `SELECT id, row_number() OVER (ORDER BY view_count DESC, ${latest}) AS position
        FROM matching WHERE view_count > 0 ORDER BY position LIMIT 5`
          : "SELECT id, 0::bigint AS position FROM matching WHERE false"
      }
    ), ordinary AS (
      SELECT id, row_number() OVER (ORDER BY ${order}) AS position
      FROM matching
    ), picked AS (
      SELECT id, position, false AS featured FROM ordinary ORDER BY position
      LIMIT (${PAGE_SIZE} - CASE WHEN $1::int = 1 THEN (SELECT count(*) FROM popular) ELSE 0 END)
      OFFSET GREATEST(0, ($1::int - 1) * ${PAGE_SIZE} - (SELECT count(*) FROM popular))
    ), visible AS (
      SELECT * FROM picked
      ${page === 1 && showPopular ? "UNION ALL SELECT id, position, true FROM popular" : ""}
    ), rows AS (
      SELECT p.*, u.nickname AS name, u.role = 'admin' AS is_admin, v.position, v.featured,
        ARRAY(SELECT image.url FROM ${images} image WHERE image.${foreignKey} = p.id ORDER BY image.url) AS image_paths
      FROM visible v JOIN matching p ON p.id = v.id LEFT JOIN users u ON u.id = p.user_id
    )
    SELECT (SELECT count(*) FROM matching) AS total,
           (SELECT count(*) FROM popular) AS featured_count,
           COALESCE(json_agg(rows ORDER BY position) FILTER (WHERE NOT featured), '[]') AS posts,
           COALESCE(json_agg(rows ORDER BY position) FILTER (WHERE featured), '[]') AS popular
    FROM rows
  `,
    values,
  );
  const { total, featured_count, posts, popular } = result.rows[0];
  return {
    totalCount: Number(total),
    featuredCount: Number(featured_count),
    posts: posts.map((row) => mapBoardPost(board, row)),
    popular: popular.map((row) => mapBoardPost(board, row)),
  };
}

module.exports = getBoardList;
