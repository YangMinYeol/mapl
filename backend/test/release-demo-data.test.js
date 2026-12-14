const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const bcrypt = require("bcrypt");
const express = require("express");
const jwt = require("jsonwebtoken");
const { PGlite } = require("@electric-sql/pglite");
const { seedReleaseData } = require("../scripts/seed-release-demo");

const db = new PGlite();
const dbPath = require.resolve("../db");
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: db,
};
const { login } = require("../controller/userController");
const verifyToken = require("../middleware/authMiddleware");
const getBoardList = require("../model/boardList");
const { free: freeComments } = require("../model/boardCommentModel");
const options = {
  adminPassword: "seed",
  devPassword: "lab",
  now: new Date("2026-12-08T12:00:00Z"),
  serverTimeZone: "UTC",
};

before(async () => {
  await db.exec(`
    CREATE TABLE users (id serial PRIMARY KEY, user_id varchar(16) UNIQUE, password text,
      nickname varchar(12) UNIQUE, role varchar(10) DEFAULT 'user', email text, session_version int DEFAULT 0);
    CREATE TABLE color (id int PRIMARY KEY, hex text);
    INSERT INTO color SELECT generate_series(1,10), '#a8c5b2';
    CREATE TABLE period_type (id int PRIMARY KEY, name text);
    INSERT INTO period_type VALUES (1,'Day'), (2,'Week'), (3,'Month'), (4,'Year'), (5,'Other');
    CREATE TABLE asset (id serial PRIMARY KEY, user_id int REFERENCES users, balance int, updated_at timestamp);
    CREATE TABLE account_book_category (id serial PRIMARY KEY, user_id int REFERENCES users, type varchar,
      name text, color_id int REFERENCES color, is_default boolean, sort_order int);
    CREATE TABLE memo (id serial PRIMARY KEY, user_id int REFERENCES users, content text, start_date date,
      end_date date, start_time time, end_time time, allday boolean, period_id int REFERENCES period_type,
      color_id int REFERENCES color, completed boolean, link varchar, is_linked boolean);
    CREATE TABLE account_book (id serial PRIMARY KEY, user_id int REFERENCES users, asset_id int REFERENCES asset,
      type varchar, occurred_at timestamp, category_id int REFERENCES account_book_category, content text, amount int, has_time boolean);
    CREATE TABLE notice (id serial PRIMARY KEY, user_id int REFERENCES users, title text, content text,
      content_format text, is_pinned boolean, created_at timestamptz);
    CREATE TABLE free (id serial PRIMARY KEY, user_id int REFERENCES users, title text, content text,
      content_format text, view_count int, created_at timestamptz);
    CREATE TABLE report (id serial PRIMARY KEY, user_id int REFERENCES users, title text, content text,
      content_format text, type text CHECK (type IN ('functional','ui','typo','etc')),
      status text CHECK (status IN ('open','in_progress','closed','no_plan')), created_at timestamptz);
    CREATE TABLE notice_image (notice_id int REFERENCES notice, url text);
    CREATE TABLE free_image (free_id int REFERENCES free, url text);
    CREATE TABLE report_image (report_id int REFERENCES report, url text);
    CREATE TABLE free_comment (id serial PRIMARY KEY, free_id int REFERENCES free, user_id int REFERENCES users, content text,
      is_private boolean, created_at timestamptz, updated_at timestamptz);
    CREATE TABLE report_comment (id serial PRIMARY KEY, report_id int REFERENCES report, user_id int REFERENCES users, content text,
      is_private boolean, created_at timestamptz, updated_at timestamptz);
  `);
  process.env.ACCESS_TOKEN_SECRET = "release-demo-test-access";
  process.env.REFRESH_TOKEN_SECRET = "release-demo-test-refresh";
});
after(() => db.close());

async function count(table) {
  const {
    rows: [{ total }],
  } = await db.query(`SELECT count(*)::int AS total FROM ${table}`);
  return total;
}

test("계정·기록과 게시판을 한 트랜잭션에서 입력하고 다시 실행해도 중복되지 않는다", async () => {
  const expected = {
    accounts: 14,
    posts: { notice: 20, free: 100, report: 15 },
  };
  assert.deepEqual(await seedReleaseData(db, options), {
    dryRun: true,
    ...expected,
  });
  assert.equal(await count("users"), 0);
  assert.deepEqual(await seedReleaseData(db, { ...options, dryRun: false }), {
    dryRun: false,
    ...expected,
  });
  assert.deepEqual(await seedReleaseData(db, { ...options, dryRun: false }), {
    alreadySeeded: true,
  });
  assert.equal(await count("users"), 14);
  assert.equal(await count("free"), 100);
  const {
    rows: [content],
  } = await db.query(`SELECT
    (SELECT count(*)::int FROM notice WHERE is_pinned) AS pinned,
    (SELECT count(DISTINCT user_id)::int FROM free) AS authors,
    (SELECT count(DISTINCT status)::int FROM report) AS report_statuses,
    (SELECT count(DISTINCT date_trunc('month', CASE
      WHEN has_time THEN (occurred_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul'
      ELSE occurred_at END))::int FROM account_book) AS months,
    (SELECT count(*)::int FROM free_comment WHERE is_private) AS private_comments,
    (SELECT count(*)::int FROM report_image) AS report_images,
    (SELECT count(*)::int FROM memo WHERE period_id = 5) AS bucket_items,
    (SELECT count(*)::int FROM memo WHERE start_date = '2027-02-12' AND period_id = 1) AS dense_day,
    (SELECT count(*)::int FROM memo WHERE is_linked) AS linked`);
  assert.equal(content.pinned, 3);
  assert.equal(content.authors, 10);
  assert.equal(content.report_statuses, 4);
  assert.equal(content.months, 24);
  assert.ok(content.private_comments > 0);
  assert.ok(content.report_images > 0);
  assert.equal(content.bucket_items, 13);
  assert.equal(content.dense_day, 11);
  assert.equal(content.linked, 5);
  const allIds = new Set();
  const featuredIds = [];
  for (let page = 1; page <= 11; page++) {
    const listing = await getBoardList("free", { page });
    assert.equal(listing.totalCount, 100);
    assert.equal(listing.featuredCount, 5);
    assert.equal(listing.posts.length, page === 1 || page === 11 ? 5 : 10);
    assert.equal(listing.popular.length, page === 1 ? 5 : 0);
    for (const { id } of listing.popular) featuredIds.push(id);
    for (const { id } of listing.posts) {
      assert.ok(!allIds.has(id));
      allIds.add(id);
    }
  }
  assert.equal(allIds.size, 100);
  assert.ok(featuredIds.every((id) => allIds.has(id)));
  const notice = (await getBoardList("notice", { page: 1 })).posts[0];
  const report = (await getBoardList("report", { page: 1 })).posts[0];
  const popular = (await getBoardList("free", { page: 1 })).popular[0];
  for (const post of [notice, report, popular]) {
    assert.ok(post.name && post.title && post.content && post.createdAt);
    assert.equal(typeof post.isAdmin, "boolean");
    assert.ok(Array.isArray(post.images));
  }
  assert.equal(notice.pinned, true);
  assert.ok(Object.hasOwn(notice, "viewCount"));
  assert.ok(popular.viewCount > 0);
  assert.ok(!Object.hasOwn(popular, "pinned"));
  assert.ok(report.type && report.status);
  assert.ok(!Object.hasOwn(report, "viewCount"));
  const {
    rows: [privateReply],
  } = await db.query(
    "SELECT free_id, user_id FROM free_comment WHERE is_private LIMIT 1",
  );
  assert.ok(
    (await freeComments.list(privateReply.free_id, null)).some(
      ({ hidden }) => hidden,
    ),
  );
  assert.ok(
    (await freeComments.list(privateReply.free_id, privateReply.user_id)).some(
      ({ isPrivate }) => isPrivate,
    ),
  );

  const {
    rows: [user],
  } = await db.query("SELECT password FROM users WHERE user_id = 'admin'");
  assert.notEqual(user.password, options.adminPassword);
  assert.equal(
    await bcrypt.compare(options.adminPassword, user.password),
    true,
  );
});

test("짧은 DB 자격 증명으로 로그인하고 시연 계정과 게시판 작성자에 일반 세션을 발급하지 않는다", async () => {
  const app = express();
  app.use(express.json());
  app.post("/login", login);
  app.get("/records", verifyToken, (_request, response) =>
    response.sendStatus(204),
  );
  const server = app.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const origin = `http://127.0.0.1:${server.address().port}`;
    const authenticate = (userId, password) =>
      fetch(`${origin}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, password }),
      });
    for (const id of ["test1", "test2"]) {
      const demo = await authenticate(id, id);
      assert.equal(demo.status, 200);
      assert.deepEqual(await demo.json(), { demoProfile: id });
      assert.match(demo.headers.get("set-cookie"), /refreshToken=;/);
    }
    assert.equal((await authenticate("test1", "incorrect")).status, 401);
    assert.equal((await authenticate("writer01", "writer01")).status, 401);
    for (const [id, password] of [
      ["admin", options.adminPassword],
      ["dev", options.devPassword],
    ]) {
      const session = await authenticate(id, password);
      assert.equal(session.status, 200);
      const { accessToken } = await session.json();
      assert.ok(accessToken);
      assert.equal(
        (
          await fetch(`${origin}/records`, {
            headers: { Authorization: `Bearer ${accessToken}` },
          })
        ).status,
        204,
      );
    }
    const {
      rows: [demo],
    } = await db.query("SELECT id FROM users WHERE user_id = 'test1'");
    const previousToken = jwt.sign(
      { id: demo.id },
      process.env.ACCESS_TOKEN_SECRET,
    );
    assert.equal(
      (
        await fetch(`${origin}/records`, {
          headers: { Authorization: `Bearer ${previousToken}` },
        })
      ).status,
      401,
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
