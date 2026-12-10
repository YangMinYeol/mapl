const db = require("../db");
const {
  subMonths,
  addMonths,
  startOfMonth,
  endOfMonth,
  format,
  parseISO,
} = require("date-fns");

function mapAccountBookRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    categoryId: row.category_id,
    type: row.type,
    content: row.content,
    amount: Number(row.amount),
    occurredAt: row.occurred_at,
    occurredDate: row.occurred_date,
    hasTime: row.has_time,
    createdAt: row.created_at,
    assetId: row.asset_id,
    categoryName: row.name,
    colorId: row.color_id,
    colorHex: row.hex,
  };
}

// 시간 지정 거래는 사용자 시간대로 조회하고, 시간 미지정 거래는 기록한 날짜 그대로 조회한다.
async function getDashboardAccountBooks(userId, startDate, endDate, timeZone) {
  const params = [userId];
  const conditions = ["ab.user_id = $1"];
  if (startDate || endDate) {
    let day = "ab.occurred_at::date";
    if (timeZone) {
      params.push(Intl.DateTimeFormat().resolvedOptions().timeZone, timeZone);
      day =
        "(CASE WHEN ab.has_time THEN (ab.occurred_at AT TIME ZONE $2) AT TIME ZONE $3 ELSE ab.occurred_at END)::date";
    }
    if (startDate) {
      params.push(startDate);
      conditions.push(`${day} >= $${params.length}`);
    }
    if (endDate) {
      params.push(endDate);
      conditions.push(`${day} <= $${params.length}`);
    }
  }

  const result = await db.query(
    `
    SELECT ab.*, abc.name, abc.color_id, c.hex,
      CASE WHEN NOT ab.has_time THEN to_char(ab.occurred_at, 'YYYY-MM-DD') END AS occurred_date
    FROM account_book ab
    JOIN account_book_category abc ON ab.category_id = abc.id
    LEFT JOIN color c ON abc.color_id = c.id
    WHERE ${conditions.join(" AND ")}
    ORDER BY ab.occurred_at DESC, ab.id DESC
  `,
    params,
  );
  return result.rows.map(mapAccountBookRow);
}

// 달력의 앞뒤 달 날짜 칸에도 거래를 표시할 수 있도록 세 달을 조회한다.
function getCalendarAccountBooks(userId, currentDate, timeZone) {
  const month = parseISO(currentDate);
  return getDashboardAccountBooks(
    userId,
    format(startOfMonth(subMonths(month, 1)), "yyyy-MM-dd"),
    format(endOfMonth(addMonths(month, 1)), "yyyy-MM-dd"),
    timeZone,
  );
}

// 시간 미지정 거래는 시각 변환 없이 기록한 날짜의 자정에 저장한다.
function toStoredTransactionDate(occurredAt, hasTime) {
  return hasTime ? new Date(occurredAt) : `${occurredAt} 00:00:00`;
}

// 거래의 금액을 SQL에서 그대로 더하거나 빼고, 취소할 때는 반대 방향으로 반영한다.
function adjustAssetBalance(
  client,
  { userId, assetId, type, amount },
  { reverse = false } = {},
) {
  const increasesBalance = reverse ? type !== "income" : type === "income";
  const operator = increasesBalance ? "+" : "-";
  return client.query(
    `
    UPDATE asset
    SET balance = balance ${operator} $1,
        updated_at = NOW()
    WHERE id = $2 AND user_id = $3
    `,
    [amount, assetId, userId],
  );
}

// 거래 등록과 잔액 반영은 함께 성공해야 한다.
async function addAccountBookItem(
  userId,
  assetId,
  type,
  occurredAt,
  categoryId,
  content,
  amount,
  hasTime = true,
) {
  const client = await db.connect();

  try {
    await client.query("BEGIN");
    // 카테고리 삭제가 기존 거래를 옮기는 동안 같은 계정에 거래를 추가하지 않는다.
    await client.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [
      userId,
    ]);

    const date = toStoredTransactionDate(occurredAt, hasTime);

    // 소유한 자산과 해당 유형의 카테고리만 거래에 연결한다.
    const inserted = await client.query(
      `
      INSERT INTO account_book(user_id, type, occurred_at, category_id, asset_id, content, amount, has_time)
      SELECT $1, $2::text, $3, c.id, a.id, $6, $7, $8
      FROM account_book_category c, asset a
      WHERE c.id = $4 AND c.user_id = $1 AND c.type = $2::text AND a.id = $5 AND a.user_id = $1
      `,
      [userId, type, date, categoryId, assetId, content, amount, hasTime],
    );

    if (!inserted.rowCount)
      throw new Error("자산 또는 카테고리를 찾을 수 없습니다.");

    await adjustAssetBalance(client, { userId, assetId, type, amount });

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// 기존 거래가 잔액에 미친 영향을 취소한 뒤 수정된 금액과 유형을 반영한다.
async function updateAccountBookItem(
  itemId,
  newType,
  newOccurredAt,
  newCategoryId,
  newContent,
  newAmount,
  hasTime,
  userId,
  expected,
) {
  const client = await db.connect();

  try {
    await client.query("BEGIN");
    // 삭제 중인 카테고리로 거래를 옮기지 않도록 거래 행보다 계정을 먼저 잠근다.
    await client.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [
      userId,
    ]);

    const selectQuery = `
      SELECT asset_id, type AS old_type, amount AS old_amount, content, category_id,
        occurred_at, has_time,
        CASE WHEN NOT has_time THEN to_char(occurred_at, 'YYYY-MM-DD') END AS occurred_date
      FROM account_book
      WHERE id = $1 AND user_id = $2
      FOR UPDATE
    `;
    const { rows } = await client.query(selectQuery, [itemId, userId]);
    const existing = rows[0];

    if (!existing) {
      throw Object.assign(
        new Error("거래가 삭제됐어요. 최신 내역을 확인해 주세요."),
        { status: 409 },
      );
    }

    const { asset_id, old_type, old_amount } = existing;
    const occurredAt =
      existing.occurred_date ?? existing.occurred_at.toISOString();
    // 잠금을 얻은 뒤 편집창을 열었을 때의 값과 비교한다.
    if (
      old_type !== expected.type ||
      Number(old_amount) !== expected.amount ||
      existing.content !== expected.content ||
      existing.category_id !== expected.categoryId ||
      existing.has_time !== expected.hasTime ||
      occurredAt !== expected.occurredAt
    ) {
      throw Object.assign(
        new Error(
          "다른 화면에서 거래가 바뀌었어요. 최신 내역을 확인해 주세요.",
        ),
        { status: 409 },
      );
    }

    await adjustAssetBalance(
      client,
      { userId, assetId: asset_id, type: old_type, amount: old_amount },
      { reverse: true },
    );
    await adjustAssetBalance(client, {
      userId,
      assetId: asset_id,
      type: newType,
      amount: newAmount,
    });

    const updated = await client.query(
      `
      UPDATE account_book
      SET type = $1,
          occurred_at = $2,
          category_id = $3,
          content = $4,
          amount = $5,
          has_time = $7
      WHERE id = $6 AND EXISTS (SELECT 1 FROM account_book_category
        WHERE id = $3 AND type = $1 AND user_id = $8)
      `,
      [
        newType,
        toStoredTransactionDate(newOccurredAt, hasTime),
        newCategoryId,
        newContent,
        newAmount,
        itemId,
        hasTime,
        userId,
      ],
    );
    if (!updated.rowCount) throw new Error("카테고리를 찾을 수 없습니다.");

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// 같은 거래의 수정·삭제가 겹쳐도 잠긴 행의 금액을 기준으로 잔액을 복원한다.
async function deleteAccountBookItem(itemId, userId) {
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    const selectQuery = `
      SELECT id, user_id, asset_id, type, amount
      FROM account_book
      WHERE id = $1 AND user_id = $2
      FOR UPDATE
    `;
    const { rows } = await client.query(selectQuery, [itemId, userId]);
    const item = rows[0];

    if (!item) {
      throw new Error("삭제할 항목을 찾을 수 없습니다.");
    }

    const { user_id, asset_id, type, amount } = item;

    await adjustAssetBalance(
      client,
      { userId: user_id, assetId: asset_id, type, amount },
      { reverse: true },
    );

    const deleteQuery = `DELETE FROM account_book WHERE id = $1`;
    await client.query(deleteQuery, [itemId]);

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  getDashboardAccountBooks,
  getCalendarAccountBooks,
  addAccountBookItem,
  updateAccountBookItem,
  deleteAccountBookItem,
};
