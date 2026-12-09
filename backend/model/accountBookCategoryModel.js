const db = require("../db");

// 화면에 보이던 카테고리가 사라졌거나 변경할 수 없는 경우를 알린다.
function categoryConflict() {
  return Object.assign(
    new Error("카테고리 목록이 바뀌었어요. 최신 목록을 확인해 주세요."),
    { status: 409 },
  );
}

function mapCategoryRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    type: row.type,
    colorId: row.color_id,
    colorHex: row.hex,
    isDefault: row.is_default,
    sortOrder: row.sort_order,
  };
}

// 카테고리 목록 가져오기
async function getCategoriesByUser(userId) {
  const query = `
    SELECT 
      abc.id,
      abc.user_id,
      abc.name,
      abc.type,
      abc.color_id,
      abc.is_default,
      abc.sort_order,
      c.hex
    FROM account_book_category abc
    LEFT JOIN color c ON abc.color_id = c.id
    WHERE abc.user_id = $1
    ORDER BY sort_order, abc.id;
  `;

  const result = await db.query(query, [userId]);
  const categories = result.rows.map(mapCategoryRow);

  const income = categories.filter((cat) => cat.type === "income");
  const expense = categories.filter((cat) => cat.type === "expense");

  return { income, expense };
}

// 카테고리 추가
async function addAccountBookCategory(userId, name, type, colorId) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    // 같은 계정에 동시에 추가할 때도 표시 순서가 겹치지 않도록 처리한다.
    await client.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [
      userId,
    ]);
    const result = await client.query(
      `
      INSERT INTO account_book_category(user_id, name, type, color_id, sort_order)
      SELECT $1, $2, $3::text, $4, COALESCE(MAX(sort_order), 0) + 1
      FROM account_book_category WHERE user_id = $1 AND type = $3::text
      HAVING COUNT(*) < 20
      RETURNING *
    `,
      [userId, name, type, colorId],
    );
    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// 가계부 카테고리 수정
async function updateAccountBookCategory(id, name, colorId, userId) {
  const query = `
    UPDATE account_book_category
    SET 
      name = $1,
      color_id = $2
    WHERE id = $3 AND user_id = $4
  `;

  const result = await db.query(query, [name, colorId, id, userId]);
  if (result.rowCount === 0) throw categoryConflict();
}

// 가계부 카테고리 삭제
async function deleteAccountBookCategory(userId, type, categoryId) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [
      userId,
    ]);

    const target = await client.query(
      "SELECT id FROM account_book_category WHERE id = $1 AND user_id = $2 AND type = $3 AND NOT is_default",
      [categoryId, userId, type],
    );
    if (target.rowCount === 0) throw categoryConflict();
    await moveItemsToDefaultCategoryOnDelete(client, userId, type, categoryId);

    const deleteQuery = `DELETE FROM account_book_category WHERE id = $1 AND user_id = $2 AND type = $3 AND NOT is_default`;
    const deleted = await client.query(deleteQuery, [categoryId, userId, type]);
    if (deleted.rowCount === 0) throw categoryConflict();

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// 가계부 카테고리 삭제 시 포함 항목들 모두 default 데이터로 이동
async function moveItemsToDefaultCategoryOnDelete(
  client,
  userId,
  type,
  categoryId,
) {
  // 기본 카테고리 조회
  const findDefaultCategoryQuery = `
    SELECT id FROM account_book_category
    WHERE user_id = $1 AND type = $2 AND is_default = true
    LIMIT 1
  `;
  const { rows } = await client.query(findDefaultCategoryQuery, [userId, type]);

  if (rows.length === 0) {
    throw new Error("기본 카테고리가 존재하지 않아 항목을 이동할 수 없습니다.");
  }

  const defaultCategoryId = rows[0].id;

  // account_book 항목의 categoryId를 기본 카테고리로 변경
  const updateQuery = `
    UPDATE account_book
    SET category_id = $1
    WHERE category_id = $2 AND user_id = $3 AND type = $4
  `;
  await client.query(updateQuery, [
    defaultCategoryId,
    categoryId,
    userId,
    type,
  ]);
}

// 가계부 카테고리 재정렬
async function reorderAccountBookCategory(reorderList, userId) {
  if (
    !Array.isArray(reorderList) ||
    reorderList.length === 0 ||
    !reorderList.every(
      (item, index) =>
        Number.isSafeInteger(item?.id) && item.sortOrder === index + 1,
    )
  ) {
    throw Object.assign(new Error("카테고리 순서가 올바르지 않아요."), {
      status: 400,
    });
  }
  const ids = new Set(reorderList.map(({ id }) => id));
  if (ids.size !== reorderList.length) {
    throw Object.assign(new Error("카테고리 순서가 올바르지 않아요."), {
      status: 400,
    });
  }
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    // 추가·삭제와 같은 잠금을 사용해 현재 목록 전체를 비교한다.
    await client.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [
      userId,
    ]);
    const { rows } = await client.query(
      "SELECT id, type FROM account_book_category WHERE user_id = $1",
      [userId],
    );
    const type = rows.find(({ id }) => ids.has(id))?.type;
    const current = rows.filter((row) => row.type === type);
    if (current.length !== ids.size || current.some(({ id }) => !ids.has(id))) {
      throw categoryConflict();
    }
    const query = `
      UPDATE account_book_category
      SET sort_order = $1
      WHERE id = $2 AND user_id = $3;
    `;
    for (const { id, sortOrder } of reorderList) {
      await client.query(query, [sortOrder, id, userId]);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  getCategoriesByUser,
  addAccountBookCategory,
  updateAccountBookCategory,
  deleteAccountBookCategory,
  reorderAccountBookCategory,
};
