const db = require("../db");
const {
  subMonths,
  addMonths,
  startOfMonth,
  endOfMonth,
  format,
  isValid,
  parseISO,
} = require("date-fns");

// PostgreSQL의 DATE를 시각으로 변환하면 서버와 브라우저의 시간대에 따라 날짜가 달라진다.
const memoColumns = `memo.*,
  to_char(memo.start_date, 'YYYY-MM-DD') AS start_day,
  to_char(memo.end_date, 'YYYY-MM-DD') AS end_day`;

// DB memo row → 프론트용 메모 객체로 매핑
function mapMemoRow(row) {
  return {
    id: Number(row.id),
    userId: row.user_id,
    content: row.content,
    startDate: row.start_day,
    endDate: row.end_day,
    startTime: row.start_time,
    endTime: row.end_time,
    allday: row.allday,
    completed: row.completed,
    periodId: row.period_id,
    link: row.link == null ? null : Number(row.link),
    isLinked: row.is_linked,
    colorId: row.color_id,
    createdAt: row.created_at,
    colorHex: row.color_hex,
    periodName: row.period_name,
  };
}

// 메모 목록 조회
async function getMemos(userId, selectedDate) {
  const query = `
    SELECT ${memoColumns},
      color.hex AS color_hex
    FROM memo 
    JOIN color ON memo.color_id = color.id
    WHERE user_id = $1 
    AND ((start_date <= $2 AND end_date >= $2) OR period_id = 5)
    ORDER BY id;
  `;
  const result = await db.query(query, [userId, selectedDate]);
  return result.rows.map(mapMemoRow);
}

// 달력 메모 목록 조회
async function getCalendarMemos(userId, currentDate) {
  const prevMonthStart = startOfMonth(subMonths(parseISO(currentDate), 1));
  const nextMonthEnd = endOfMonth(addMonths(parseISO(currentDate), 1));

  const startDate = format(prevMonthStart, "yyyy-MM-dd");
  const endDate = format(nextMonthEnd, "yyyy-MM-dd");

  const query = `
    SELECT 
      ${memoColumns},
      color.hex AS color_hex
    FROM memo
    JOIN color ON memo.color_id = color.id
    WHERE memo.user_id = $1
      AND memo.end_date >= $2
      AND memo.start_date <= $3
  `;

  const result = await db.query(query, [userId, startDate, endDate]);
  return result.rows.map(mapMemoRow);
}

function conflict() {
  return Object.assign(
    new Error(
      "메모 연결 상태가 바뀌었거나 올바르지 않아요. 목록을 새로고침해 주세요.",
    ),
    { status: 409 },
  );
}

function memoId(value) {
  if (
    (typeof value === "number" ||
      (typeof value === "string" && /^\d+$/.test(value))) &&
    Number.isInteger(Number(value)) &&
    Number(value) > 0 &&
    Number(value) <= 2147483647
  )
    return Number(value);
  throw Object.assign(new Error("메모 번호가 올바르지 않아요."), {
    status: 400,
  });
}

async function withMemoTransaction(userId, action) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    // 같은 계정의 메모 변경은 연결 상태를 읽기 전에 이 잠금을 먼저 잡는다.
    await client.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [
      userId,
    ]);
    const result = await action(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function findOwnedMemo(client, userId, id) {
  const {
    rows: [memo],
  } = await client.query(
    "SELECT id, link, is_linked, content, completed FROM memo WHERE user_id = $1 AND id = $2",
    [userId, id],
  );
  if (!memo)
    throw Object.assign(new Error("메모를 찾을 수 없어요."), { status: 404 });
  return {
    ...memo,
    id: Number(memo.id),
    link: memo.link == null ? null : Number(memo.link),
  };
}

const isIndependent = (memo) =>
  !memo.is_linked && (memo.link == null || memo.link === memo.id);

// 복사본은 독립된 기록으로 만들고, 연결본은 원본 그룹의 현재 내용과 완료 상태를 이어받는다.
async function addMemo(memos, userId) {
  return withMemoTransaction(userId, async (client) => {
    const insertedMemos = [];

    for (const memo of memos) {
      if (memo.isLinked) {
        const source = await findOwnedMemo(
          client,
          userId,
          memoId(memo.sourceMemoId),
        );
        let rootId = source.id;
        if (source.is_linked) {
          await requireGroupMember(client, userId, source, source.link);
          rootId = source.link;
        } else if (!isIndependent(source)) {
          throw conflict();
        }
        const id = await insertMemo(
          client,
          { ...memo, userId, content: source.content },
          rootId,
          Boolean(source.completed),
        );
        insertedMemos.push(id);
        await client.query(
          "UPDATE memo SET link = id, is_linked = true WHERE id = $1 AND user_id = $2",
          [rootId, userId],
        );
      } else {
        insertedMemos.push(await insertMemo(client, { ...memo, userId }));
      }
    }

    const { rows } = await client.query(
      "SELECT * FROM memo WHERE id = ANY($1::int[]) ORDER BY id",
      [insertedMemos],
    );
    return rows;
  });
}

async function insertMemo(
  client,
  {
    userId,
    content,
    startDate,
    endDate,
    startTime = null,
    endTime = null,
    allDay = true,
    periodId,
    colorId = 5,
  },
  linkId = null,
  completed = false,
) {
  const query = `
    INSERT INTO memo (user_id, content, start_date, end_date, start_time, end_time, allday, period_id, color_id, is_linked, link, completed)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    RETURNING id;
  `;
  const result = await client.query(query, [
    userId,
    content,
    startDate,
    endDate,
    startTime,
    endTime,
    allDay,
    periodId,
    colorId,
    linkId !== null,
    linkId,
    completed,
  ]);
  const id = result.rows[0].id;
  if (linkId === null)
    await client.query("UPDATE memo SET link = id WHERE id = $1", [id]);
  return id;
}

// 오래된 화면에서 보낸 그룹 변경은 원본과 선택한 메모가 여전히 같은 그룹일 때만 허용한다.
async function requireGroupMember(client, userId, memo, linkId) {
  if (linkId == null || !memo.is_linked || memo.link !== linkId)
    throw conflict();
  const { rows } = await client.query(
    "SELECT id FROM memo WHERE user_id = $1 AND link = $2 AND is_linked ORDER BY id",
    [userId, linkId],
  );
  const ids = rows.map(({ id }) => Number(id));
  if (ids.length < 2 || !ids.includes(linkId)) throw conflict();
  return ids;
}

// 일정과 색상은 선택한 메모에 저장하고, 내용은 같은 그룹에 공유한다.
async function updateMemo(memo, userId) {
  const {
    id,
    content,
    startDate,
    endDate,
    startTime,
    endTime,
    allDay,
    colorId,
  } = memo;
  return withMemoTransaction(userId, async (client) => {
    const current = await findOwnedMemo(client, userId, memoId(id));
    if (Object.hasOwn(memo, "expectedLinkId")) {
      const expected = memo.expectedLinkId;
      const matches =
        expected === null
          ? isIndependent(current)
          : current.is_linked && current.link === memoId(expected);
      if (!matches) throw conflict();
    }
    if (current.is_linked)
      await requireGroupMember(client, userId, current, current.link);
    await client.query(
      `UPDATE memo SET content = $1, start_date = $2, end_date = $3, start_time = $4,
        end_time = $5, allday = $6, color_id = $7 WHERE id = $8 AND user_id = $9`,
      [
        content,
        startDate,
        endDate,
        startTime,
        endTime,
        allDay,
        colorId,
        id,
        userId,
      ],
    );
    if (current.is_linked) {
      await client.query(
        "UPDATE memo SET content = $1 WHERE link = $2 AND user_id = $3 AND is_linked AND id <> $4",
        [content, current.link, userId, current.id],
      );
    }
  });
}

// 메모 삭제
async function deleteMemo(id, userId) {
  return changeIndependentMemo(
    id,
    userId,
    "DELETE FROM memo WHERE id = $1 AND user_id = $2",
  );
}

// 링크 메모 일괄 삭제
async function deleteLinkedMemos(linkId, id, userId) {
  return withMemoTransaction(userId, async (client) => {
    const target = await findOwnedMemo(client, userId, memoId(id));
    const ids = await requireGroupMember(
      client,
      userId,
      target,
      memoId(linkId),
    );
    await client.query(
      "DELETE FROM memo WHERE user_id = $1 AND id = ANY($2::int[])",
      [userId, ids],
    );
  });
}

// 반복 요청에도 선택한 완료 상태를 그대로 저장한다.
async function setMemoCompletion(id, completed, userId) {
  validateCompletion(completed);
  return changeIndependentMemo(
    id,
    userId,
    "UPDATE memo SET completed = $3 WHERE id = $1 AND user_id = $2",
    [completed],
  );
}

// 소유권과 연결 상태를 확인한 뒤 독립 메모를 변경한다.
function changeIndependentMemo(id, userId, query, values = []) {
  return withMemoTransaction(userId, async (client) => {
    const target = await findOwnedMemo(client, userId, memoId(id));
    if (!isIndependent(target)) throw conflict();
    return client.query(query, [target.id, userId, ...values]);
  });
}

// 문자열 등 불리언이 아닌 완료 상태를 거절한다.
function validateCompletion(completed) {
  if (typeof completed !== "boolean") {
    throw Object.assign(new Error("완료 상태가 올바르지 않아요."), {
      status: 400,
    });
  }
}

// 링크 메모 상태 일괄 변경
async function setLinkedMemosCompletion(linkId, id, completed, userId) {
  validateCompletion(completed);
  return withMemoTransaction(userId, async (client) => {
    const target = await findOwnedMemo(client, userId, memoId(id));
    const ids = await requireGroupMember(
      client,
      userId,
      target,
      memoId(linkId),
    );
    await client.query(
      "UPDATE memo SET completed = $3 WHERE user_id = $1 AND id = ANY($2::int[])",
      [userId, ids, completed],
    );
  });
}

// 존재하는 날짜를 YYYY-MM-DD 형식으로만 받는다.
function isCalendarDay(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = parseISO(value);
  return isValid(date) && format(date, "yyyy-MM-dd") === value;
}

// 이전 날짜 비교와 갱신을 한 쿼리에서 처리해 최신 일정을 보호한다.
async function postponeMemo(
  { memoId: id, startDate, endDate, expectedStartDate, expectedEndDate },
  userId,
) {
  const dates = [startDate, endDate, expectedStartDate, expectedEndDate];
  if (
    !dates.every(isCalendarDay) ||
    startDate > endDate ||
    expectedStartDate > expectedEndDate
  ) {
    throw Object.assign(new Error("메모 날짜가 올바르지 않아요."), {
      status: 400,
    });
  }
  const query = `
    UPDATE memo
    SET start_date = $1,
        end_date = $2
    WHERE id = $3 AND user_id = $4
      AND start_date = $5 AND end_date = $6
  `;
  const result = await db.query(query, [
    startDate,
    endDate,
    memoId(id),
    userId,
    expectedStartDate,
    expectedEndDate,
  ]);
  if (result.rowCount === 0) {
    throw Object.assign(
      new Error("메모 일정이 바뀌었어요. 최신 목록을 확인해 주세요."),
      { status: 409 },
    );
  }
}

async function getLinkedMemos(linkId, userId) {
  const query = `
    SELECT ${memoColumns},
      color.hex AS color_hex,
      period_type.name AS period_name
    FROM memo 
    LEFT JOIN color
    ON memo.color_id = color.id
    LEFT JOIN period_type
    ON memo.period_id = period_type.id
    WHERE link = $1 AND memo.user_id = $2 AND memo.is_linked;
  `;
  const result = await db.query(query, [memoId(linkId), userId]);
  return result.rows.map(mapMemoRow);
}

// 연결본을 독립시킨다. 둘만 연결돼 있었다면 남은 원본도 독립 상태로 되돌린다.
async function unlinkMemo(id, linkId, userId) {
  const expectedGroup = memoId(linkId);
  return withMemoTransaction(userId, async (client) => {
    const target = await findOwnedMemo(client, userId, memoId(id));
    if (
      target.id === expectedGroup ||
      (target.id === target.link && target.is_linked)
    )
      throw conflict();
    if (isIndependent(target)) {
      const { rows } = await client.query(
        "SELECT id FROM memo WHERE user_id = $1 AND id = $2 AND NOT is_linked AND link = $3",
        [userId, expectedGroup, expectedGroup],
      );
      return {
        status: "already_unlinked",
        detachedIds: [target.id, ...rows.map(({ id }) => Number(id))],
      };
    }

    const ids = await requireGroupMember(client, userId, target, expectedGroup);
    const detachedIds = ids.length === 2 ? ids : [target.id];
    await client.query(
      "UPDATE memo SET link = id, is_linked = false WHERE user_id = $1 AND id = ANY($2::int[])",
      [userId, detachedIds],
    );
    return { status: "unlinked", detachedIds };
  });
}

module.exports = {
  getMemos,
  getCalendarMemos,
  addMemo,
  updateMemo,
  deleteMemo,
  deleteLinkedMemos,
  setMemoCompletion,
  setLinkedMemosCompletion,
  postponeMemo,
  getLinkedMemos,
  unlinkMemo,
};
