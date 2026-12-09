const bcrypt = require("bcrypt");
const { Pool } = require("pg");
const { createBoardSamples, writerNames } = require("./release-board-data");

const seedImages = Object.fromEntries(
  ["calendar", "memo", "ledger", "window"].map((key) => [
    key,
    `/sample-images/${key}`,
  ]),
);
const sampleMemoNames = [
  "메일 초안 확인",
  "빈 날짜와 기록 비교",
  "중간 보고서 제출",
  "책 반납",
  "분기 일정 다시 보기",
  "다음 회의 안건 정리",
];
const bucketList = [
  "계절마다 산책 코스 하나씩 기록하기",
  "한강 자전거길 완주하기",
  "국내 야간열차 타 보기",
  "친구와 독립서점 투어",
  "여름에 스노클링 배우기",
  "가족 이야기 작은 책으로 만들기",
  "수영 1km 쉬지 않고 완주하기",
  "주말마다 새 레시피 하나 도전",
  "별이 보이는 곳에서 하룻밤 보내기",
  "나만의 플레이리스트 12개 만들기",
  "전국 미술관 열 곳 방문하기",
  "집에 작은 책장 만들기",
  "토요일 아침 봉사 참여하기",
];
const transactionNames = {
  식비: ["구내식당", "친구와 저녁", "시장 장보기"],
  교통: ["교통카드 충전", "기차표 예매", "택시"],
  고정비: ["관리비", "통신비", "음악 구독"],
  문화생활: ["독립출판물", "전시 입장권", "영화 예매"],
  분류변경테스트: ["작업 도구", "우편 발송", "소모품 구입"],
  급여: ["월 급여"],
  외주: ["작업 정산"],
  환급: ["교통비 환급"],
};
const ledgerCategories = [
  ["expense", "식비"],
  ["expense", "교통"],
  ["expense", "고정비"],
  ["expense", "문화생활"],
  ["expense", "분류변경테스트"],
  ["expense", "빈분류테스트"],
  ["income", "급여"],
  ["income", "외주"],
  ["income", "환급"],
];
const freeReplies = [
  [
    "저도 이번 주에 비슷하게 기록해 봤어요.",
    "다음 달에도 잘 이어지면 후기 부탁드려요.",
  ],
  [
    "읽으니 저도 오늘 한 줄은 적어야겠네요.",
    "저는 날짜를 먼저 골라 두니까 찾기 편했어요.",
  ],
  [
    "이런 이야기 좋아요. 주말에 한 번 해볼게요.",
    "저도 비슷한 날이 많아요. 일단 기억나는 것만 남겼더니 편하더라고요.",
  ],
  [
    "저는 지난달에 시작했는데 하다 보니 습관이 됐어요.",
    "고맙습니다. 다음 주 계획에 적어뒀어요.",
  ],
];

function seedAccounts(adminPassword, devPassword) {
  return [
    {
      login: "admin",
      password: adminPassword,
      role: "admin",
      nickname: "관리자",
    },
    { login: "test1", password: "test1", role: "demo", nickname: "익명A" },
    { login: "test2", password: "test2", role: "demo", nickname: "익명B" },
    { login: "dev", password: devPassword, role: "user", nickname: "개발자" },
    ...writerNames.map((nickname, index) => {
      const login = `writer${String(index + 1).padStart(2, "0")}`;
      return { login, password: login, role: "author", nickname };
    }),
  ];
}

async function insertAccount(client, account) {
  const hash = await bcrypt.hash(account.password, 10);
  const {
    rows: [user],
  } = await client.query(
    "INSERT INTO users (user_id, nickname, password, email, role) VALUES ($1, $2, $3, NULL, $4) RETURNING id",
    [account.login, account.nickname, hash, account.role],
  );
  if (account.role !== "author") {
    await client.query("INSERT INTO asset (user_id, balance) VALUES ($1, 0)", [
      user.id,
    ]);
    await client.query(
      `INSERT INTO account_book_category (user_id, type, name, color_id, is_default, sort_order)
       VALUES ($1, 'income', '기타', 10, true, 0), ($1, 'expense', '기타', 10, true, 0)`,
      [user.id],
    );
  }
  return user.id;
}

function dateLabel(date) {
  return date.toISOString().slice(0, 10);
}

function monthDate(now, offset, day) {
  return dateLabel(
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, day)),
  );
}

async function insertDevelopmentPlanner(client, userId, serverTimeZone) {
  const {
    rows: [asset],
  } = await client.query("SELECT id FROM asset WHERE user_id = $1", [userId]);
  const { rows: colorRows } = await client.query(
    "SELECT id FROM color ORDER BY id LIMIT 10",
  );
  const colorIds = colorRows.map(({ id }) => id);
  if (!colorIds.includes(10))
    throw new Error("기본 색상 ID 10을 확인해 주세요.");
  const { rows: periods } = await client.query(
    "SELECT id, name FROM period_type",
  );
  const periodId = Object.fromEntries(
    periods.map(({ id, name }) => [name, id]),
  );
  if (
    ["Day", "Week", "Month", "Year", "Other"].some((name) => !periodId[name])
  ) {
    throw new Error("메모 기간 기본 데이터가 누락됐습니다.");
  }
  const categories = [];
  const positions = { income: 0, expense: 0 };
  for (const [index, [type, name]] of ledgerCategories.entries()) {
    const {
      rows: [category],
    } = await client.query(
      `INSERT INTO account_book_category (user_id, type, name, color_id, is_default, sort_order)
       VALUES ($1, $2, $3, $4, false, $5) RETURNING id`,
      [
        userId,
        type,
        name,
        colorIds[index % colorIds.length],
        ++positions[type],
      ],
    );
    categories.push({ ...category, type, name });
  }

  let balance = 0;
  const memoRows = [];
  const transactionRows = [];
  const start = new Date("2026-01-01T00:00:00Z");
  const formatTimestamp = new Intl.DateTimeFormat("sv-SE", {
    timeZone: serverTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  async function memo({
    content,
    start,
    end = start,
    period = "Day",
    completed = false,
    time = null,
    link = null,
    colorIndex = 0,
  }) {
    const {
      rows: [record],
    } = await client.query(
      `INSERT INTO memo (user_id, content, start_date, end_date, start_time, end_time, allday, period_id,
        color_id, completed, link, is_linked)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
      [
        userId,
        content,
        start,
        end,
        time?.[0] ?? null,
        time?.[1] ?? null,
        !time,
        periodId[period],
        colorIds[colorIndex % colorIds.length],
        completed,
        link,
        link !== null,
      ],
    );
    return record.id;
  }
  function transaction(category, content, date, amount, time) {
    // 시간 있는 거래는 백엔드의 timestamp 해석 기준으로 저장한다.
    const occurredAt = time
      ? formatTimestamp.format(new Date(`${date}T${time}:00+09:00`))
      : `${date} 00:00:00`;
    transactionRows.push({
      type: category.type,
      occurred_at: occurredAt,
      category_id: category.id,
      content,
      amount,
      has_time: Boolean(time),
    });
    balance += category.type === "income" ? amount : -amount;
  }
  function sampleMemo(
    content,
    startDate,
    endDate = startDate,
    period = "Day",
    index = 0,
    time = false,
  ) {
    memoRows.push({
      content,
      start_date: startDate,
      end_date: endDate,
      period_id: periodId[period],
      color_id: colorIds[index % colorIds.length],
      completed: index % 5 === 1,
      start_time: time ? "09:05" : null,
      end_time: time ? "10:20" : null,
    });
  }
  const expenses = categories.filter(
    ({ type, name }) => type === "expense" && name !== "빈분류테스트",
  );
  const income = categories.filter(({ type }) => type === "income");
  for (let month = 0; month < 24; month++) {
    const first = monthDate(start, month, 1);
    const last = monthDate(start, month + 1, 0);
    const days = Number(last.slice(-2));
    sampleMemo("월간 기록 검토", first, last, "Month", month);
    for (const day of [3, 10, 17, 24]) {
      const monday = new Date(`${monthDate(start, month, day)}T00:00:00Z`);
      monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
      const sunday = new Date(monday);
      sunday.setUTCDate(sunday.getUTCDate() + 6);
      sampleMemo(
        "이번 주 일정과 지출 확인",
        dateLabel(monday),
        dateLabel(sunday),
        "Week",
        month + day,
      );
    }
    for (let day = 1; day <= days; day++) {
      const date = monthDate(start, month, day);
      const memoCount =
        day === 12
          ? 10
          : day % 7 === 2 || day % 7 === 5
            ? 0
            : day % 4 === 0
              ? 3
              : 1;
      for (let slot = 0; slot < memoCount; slot++) {
        const index = month * 31 + day + slot;
        const content =
          slot < sampleMemoNames.length
            ? sampleMemoNames[index % sampleMemoNames.length]
            : bucketList[index % bucketList.length];
        sampleMemo(content, date, date, "Day", index, slot % 3 === 1);
      }
      const tradeCount =
        day === 12 ? 11 : day % 6 === 2 ? 0 : day % 4 === 0 ? 4 : 2;
      for (let slot = 0; slot < tradeCount; slot++) {
        const index = month * 31 + day + slot;
        const category = expenses[index % expenses.length];
        const names = transactionNames[category.name];
        transaction(
          category,
          names[index % names.length],
          date,
          3500 + (index % 18) * 1400,
          slot % 3 === 0 ? "12:35" : null,
        );
      }
    }
    income.forEach((category, index) =>
      transaction(
        category,
        transactionNames[category.name][0],
        monthDate(start, month, [25, 10, 19][index]),
        [2460000, 180000, 24400][index] + month * 800,
      ),
    );
    transaction(expenses[0], "월 초 실제 자정 거래", first, 8600, "00:00");
    transaction(expenses[0], "월 초 시간 미지정 거래", first, 7900);
    transaction(expenses[1], "월말 심야 귀가", last, 13300, "23:55");
  }

  for (const year of [2026, 2027]) {
    sampleMemo(
      "올해 기록 프로젝트 마무리",
      `${year}-01-01`,
      `${year}-12-31`,
      "Year",
      year,
    );
  }
  bucketList.forEach((content, index) =>
    sampleMemo(content, null, null, "Other", index),
  );
  const reference = "2027-02-12";
  sampleMemo(
    "가계부를 정리하고, 이번 주에 끝낸 항목과 아직 남은 일정을 확인한다. 달력의 여러 날짜를 오가며 업무와 개인 약속도 함께 조정해 본다.",
    reference,
  );
  await client.query(
    `
    INSERT INTO memo (user_id, content, start_date, end_date, start_time, end_time, allday, period_id, color_id, completed, is_linked)
    SELECT $1, m.content, m.start_date, m.end_date, m.start_time, m.end_time, m.start_time IS NULL,
      m.period_id, m.color_id, m.completed, false
    FROM jsonb_to_recordset($2::jsonb) AS m(content text, start_date date, end_date date,
      start_time time, end_time time, period_id int, color_id int, completed bool)`,
    [userId, JSON.stringify(memoRows)],
  );
  await client.query(
    `
    INSERT INTO account_book (user_id, asset_id, type, occurred_at, category_id, content, amount, has_time)
    SELECT $1, $2, t.type, t.occurred_at, t.category_id, t.content, t.amount, t.has_time
    FROM jsonb_to_recordset($3::jsonb) AS t(type text, occurred_at timestamp, category_id int, content text, amount int, has_time bool)`,
    [userId, asset.id, JSON.stringify(transactionRows)],
  );
  const monday = new Date(`${reference}T00:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const sunday = new Date(monday);
  sunday.setUTCDate(sunday.getUTCDate() + 6);
  for (const size of [2, 3]) {
    const content = `${size}건 연결 메모 검증`;
    const root = await memo({
      content,
      start: dateLabel(monday),
      end: dateLabel(sunday),
      period: "Week",
    });
    await client.query(
      "UPDATE memo SET link = id, is_linked = true WHERE id = $1 AND user_id = $2",
      [root, userId],
    );
    for (let index = 1; index < size; index++) {
      const childDay = new Date(monday);
      childDay.setUTCDate(childDay.getUTCDate() + index);
      await memo({ content, start: dateLabel(childDay), link: root });
    }
  }
  await client.query(
    "UPDATE memo SET link = id WHERE user_id = $1 AND NOT is_linked AND link IS NULL",
    [userId],
  );
  await client.query(
    "UPDATE asset SET balance = $1 WHERE id = $2 AND user_id = $3",
    [balance, asset.id, userId],
  );
}

async function insertBoardSamples(client, users, now, images) {
  const samples = createBoardSamples(images);
  const authorIds = writerNames.map((_, index) =>
    users.get(`writer${String(index + 1).padStart(2, "0")}`),
  );
  for (const [board, posts] of Object.entries(samples)) {
    for (const [index, post] of posts.entries()) {
      const author =
        board === "notice"
          ? users.get("admin")
          : authorIds[(index + Math.floor(index / 10)) % authorIds.length];
      const createdAt = new Date(
        now.getTime() -
          ((index + (board === "free" ? 1 : 0)) * 35 + 80) * 60 * 60 * 1000,
      );
      const values = [author, post.title, post.content, createdAt];
      const columns = {
        notice: ["is_pinned", [post.pinned]],
        free: ["view_count", [post.views]],
        report: ["type, status", [post.type, post.status]],
      };
      const [extraColumns, extraValues] = columns[board];
      const params = extraValues
        .map((_, offset) => `$${5 + offset}`)
        .join(", ");
      const {
        rows: [{ id }],
      } = await client.query(
        `INSERT INTO ${board} (user_id, title, content, created_at, content_format, ${extraColumns})
         VALUES ($1, $2, $3, $4, 'markdown', ${params}) RETURNING id`,
        [...values, ...extraValues],
      );
      if (post.image) {
        await client.query(
          `INSERT INTO ${board}_image (${board}_id, url) VALUES ($1, $2)`,
          [id, post.image],
        );
      }
      if (board === "notice") continue;
      const replies =
        board === "report"
          ? [
              ...(post.authorReply
                ? [[author, post.authorReply, index % 4 === 0]]
                : []),
              [
                users.get("admin"),
                post.status === "closed"
                  ? "현재 동작과 검증 결과를 확인했습니다."
                  : "제보를 확인했습니다. 본문의 조건을 기준으로 살펴보겠습니다.",
                false,
              ],
            ]
          : index % 5 === 0
            ? []
            : freeReplies[index % freeReplies.length]
                .slice(0, index % 3 === 0 ? 1 : 2)
                .map((content, offset) => [
                  authorIds[(index + offset + 3) % authorIds.length],
                  content,
                  index % 11 === 0 && offset === 1,
                ]);
      for (const [
        offset,
        [replyAuthor, content, isPrivate],
      ] of replies.entries()) {
        const repliedAt = new Date(
          createdAt.getTime() + (offset + 1) * 2 * 60 * 60 * 1000,
        );
        await client.query(
          `INSERT INTO ${board}_comment (${board}_id, user_id, content, is_private, created_at) VALUES ($1, $2, $3, $4, $5)`,
          [id, replyAuthor, content, isPrivate, repliedAt],
        );
      }
    }
  }
  return Object.fromEntries(
    Object.entries(samples).map(([board, posts]) => [board, posts.length]),
  );
}

async function seedReleaseData(
  client,
  {
    adminPassword,
    devPassword,
    now = new Date(),
    dryRun = true,
    images = seedImages,
    serverTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
  },
) {
  if (
    !adminPassword ||
    !devPassword ||
    [adminPassword, devPassword].some(
      (password) => Buffer.byteLength(password) > 72,
    )
  ) {
    throw new Error("관리자와 개발용 비밀번호를 각각 전달해 주세요.");
  }
  const accounts = seedAccounts(adminPassword, devPassword);
  await client.query("BEGIN");
  try {
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext('mapl:release-demo'))",
    );
    const { rows: existing } = await client.query(
      "SELECT user_id, role, nickname FROM users WHERE user_id = ANY($1::text[])",
      [accounts.map(({ login }) => login)],
    );
    if (existing.length) {
      const matches = accounts.every(({ login, role, nickname }) =>
        existing.some(
          (user) =>
            user.user_id === login &&
            user.role === role &&
            user.nickname === nickname,
        ),
      );
      if (!matches)
        throw new Error(
          "일부 초기 계정이 이미 있거나 정보가 다릅니다. 새 격리 DB 또는 초기화 범위를 확인해 주세요.",
        );
      await client.query("ROLLBACK");
      return { alreadySeeded: true };
    }
    const users = new Map();
    for (const account of accounts)
      users.set(account.login, await insertAccount(client, account));
    await insertDevelopmentPlanner(client, users.get("dev"), serverTimeZone);
    const posts = await insertBoardSamples(client, users, now, images);
    await client.query(dryRun ? "ROLLBACK" : "COMMIT");
    return { dryRun, accounts: accounts.length, posts };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

async function main() {
  const url = new URL(process.env.MAPL_SEED_DATABASE_URL);
  const apply = process.argv.includes("--apply");
  if (
    !["postgresql:", "postgres:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
  ) {
    throw new Error(
      "시연 리허설은 루프백 주소의 별도 PostgreSQL DB에서만 실행할 수 있습니다.",
    );
  }
  if (!/^\/mapl_(?:demo|rehearsal)(?:_[a-z0-9]+)?$/.test(url.pathname)) {
    throw new Error(
      "리허설 DB 이름은 mapl_demo 또는 mapl_rehearsal로 시작해야 합니다.",
    );
  }
  const pool = new Pool({ connectionString: url.toString() });
  try {
    const client = await pool.connect();
    try {
      const result = await seedReleaseData(client, {
        adminPassword: process.env.MAPL_SEED_ADMIN_PASSWORD,
        devPassword: process.env.MAPL_SEED_DEV_PASSWORD,
        serverTimeZone: process.env.MAPL_SEED_APP_TIME_ZONE,
        dryRun: !apply,
      });
      console.log(JSON.stringify(result, null, 2));
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(
      error.code ??
        (error instanceof TypeError
          ? "리허설 DB 주소를 확인해 주세요."
          : error.message),
    );
    process.exitCode = 1;
  });
}

module.exports = { seedReleaseData };
