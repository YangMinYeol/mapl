const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const express = require("express");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const { PGlite } = require("@electric-sql/pglite");

const pg = new PGlite();
const dbPath = require.resolve("../db");
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: { query: pg.query.bind(pg) } };
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/recovery", require("../route/accountRecoveryRoute"));
app.post("/refresh", require("../controller/userController").refreshToken);
app.get("/protected", require("../middleware/authMiddleware"), (_req, res) => res.sendStatus(204));

let server;
let origin;
const sent = [];
const originalCreateTransport = nodemailer.createTransport;
before(async () => {
  await pg.exec(`
    CREATE TABLE users (id integer PRIMARY KEY, user_id text NOT NULL, email text, password text,
      updated_at timestamptz, session_version integer NOT NULL DEFAULT 0);
    CREATE TABLE social_identity (user_id integer REFERENCES users(id));
    CREATE TABLE account_recovery_token (
      user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      digest text UNIQUE NOT NULL, email text NOT NULL, expires_at timestamptz NOT NULL
    );
    CREATE TABLE account_recovery_limit (bucket text PRIMARY KEY, attempts integer NOT NULL, expires_at timestamptz NOT NULL);
    INSERT INTO users (id, user_id, email, password, updated_at)
      VALUES (1, 'journal1', 'user@example.test', 'old', now()),
             (2, 'socialabc', 'social@example.test', 'old', now());
    INSERT INTO social_identity VALUES (2);
  `);
  process.env.GMAIL_USER = "test@example.test";
  process.env.GMAIL_APP_PASSWORD = "test test test test";
  process.env.ACCOUNT_RECOVERY_ORIGIN = "https://example.test";
  process.env.REFRESH_TOKEN_SECRET = "account-recovery-refresh-test";
  process.env.ACCESS_TOKEN_SECRET = "account-recovery-access-test";
  nodemailer.createTransport = ({ service, auth }) => {
    assert.equal(service, "gmail");
    assert.deepEqual(auth, { user: "test@example.test", pass: "testtesttesttest" });
    return { sendMail: async (message) => { sent.push(message); } };
  };
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  nodemailer.createTransport = originalCreateTransport;
  if (server?.listening) await new Promise((resolve) => server.close(resolve));
  await pg.close();
});

const post = (route, data, headers = {}) => fetch(`${origin}${route}`, {
  method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(data),
});
const request = (data) => post("/recovery/request", data);
const reset = (token) => post("/recovery/reset", { token, password: "NewMapl12!" });
const latestToken = () => new URLSearchParams(new URL(sent.at(-1).html.match(/href="([^"]+)"/)[1]).hash.slice(1)).get("token");

test("공개 환경에서는 별도 설정 전 계정 복구를 비활성화한다", async (t) => {
  const original = process.env.NODE_ENV;
  const enabled = process.env.ACCOUNT_RECOVERY_ENABLED;
  t.after(() => {
    if (original === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = original;
    if (enabled === undefined) delete process.env.ACCOUNT_RECOVERY_ENABLED;
    else process.env.ACCOUNT_RECOVERY_ENABLED = enabled;
  });
  process.env.NODE_ENV = "production";
  delete process.env.ACCOUNT_RECOVERY_ENABLED;
  assert.equal((await request({ mode: "id", email: "user@example.test" })).status, 503);
  assert.equal(sent.length, 0);
});

test("일반 계정의 아이디를 메일 발송 없이 반환한다", async () => {
  const registered = await request({ mode: "id", email: "USER@example.test" });
  const social = await request({ mode: "id", email: "social@example.test" });
  const unknown = await request({ mode: "id", email: "unknown@example.test" });
  assert.equal(registered.status, 200);
  assert.equal(social.status, 404);
  assert.equal(unknown.status, 404);
  const message = await unknown.json();
  assert.deepEqual(await social.json(), message);

  assert.deepEqual(await registered.json(), { userId: "journal1" });
  assert.equal(sent.length, 0);
});

test("재설정은 만료·재사용을 거절하고 기존 액세스 및 갱신 토큰을 폐기한다", async () => {
  const access = jwt.sign({ id: 1, userId: "journal1", version: 0 }, process.env.ACCESS_TOKEN_SECRET);
  const refresh = jwt.sign({ id: 1, userId: "journal1", version: 0 }, process.env.REFRESH_TOKEN_SECRET);
  const protectedRequest = () => fetch(`${origin}/protected`, { headers: { Authorization: `Bearer ${access}` } });
  assert.equal((await protectedRequest()).status, 204);
  const body = { mode: "password", userId: "journal1", email: "user@example.test" };
  assert.equal((await request({ ...body, email: "social@example.test", userId: "socialabc" })).status, 404);
  assert.equal((await request({ ...body, email: "unknown@example.test" })).status, 404);
  assert.equal(sent.length, 0);
  assert.equal((await request(body)).status, 200);
  assert.equal(sent.length, 1);
  assert.match(sent[0].html, /5분 동안/);
  assert.equal(sent[0].from.address, "test@example.test");
  assert.equal(sent[0].to, "user@example.test");
  const expired = latestToken();
  await pg.query("UPDATE account_recovery_token SET expires_at = now() - interval '1 second'");
  assert.equal((await reset(expired)).status, 400);
  assert.equal((await request(body)).status, 200);
  assert.equal(sent.length, 2);
  const token = latestToken();
  assert.equal((await reset(token)).status, 200);
  assert.equal((await reset(token)).status, 400);
  assert.equal((await protectedRequest()).status, 401);
  assert.equal((await post("/refresh", {}, { Cookie: `refreshToken=${refresh}` })).status, 401);
  const { rows: [account] } = await pg.query("SELECT password, session_version FROM users WHERE id = 1");
  assert.equal(account.session_version, 1);
  assert.equal(await require("bcrypt").compare("NewMapl12!", account.password), true);
  assert.equal((await request(body)).status, 200);
  assert.equal((await request(body)).status, 429);
  assert.equal((await request(body)).status, 429);
});
