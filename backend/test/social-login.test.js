const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { createHash, randomBytes } = require("node:crypto");
const express = require("express");
const { PGlite } = require("@electric-sql/pglite");

const pg = new PGlite();
const dbPath = require.resolve("../db");
async function query(sql, args) {
  const result = await pg.query(sql, args);
  return {
    rows: result.rows,
    rowCount: result.affectedRows ?? result.rows.length,
  };
}
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: { query, connect: async () => ({ query, release() {} }) },
};
before(async () => {
  await pg.exec(`
    CREATE TABLE users (id serial PRIMARY KEY, role text DEFAULT 'user', name varchar(10),
      user_id text UNIQUE, password text, email text UNIQUE, zipcode text, address text, detail_address text,
      updated_at timestamptz, session_version integer NOT NULL DEFAULT 0);
    CREATE TABLE account_recovery_token (user_id integer PRIMARY KEY REFERENCES users(id));
    CREATE TABLE asset (id serial PRIMARY KEY, user_id int REFERENCES users(id), balance numeric);
    CREATE TABLE account_book_category (id serial PRIMARY KEY, user_id int REFERENCES users(id),
      type text, name text, color_id int, is_default boolean, sort_order int);
    INSERT INTO users (id, role, name) VALUES (1, 'admin', 'Admin'), (2, 'user', 'Example'), (3, 'user', 'Other');
    UPDATE users SET email = 'google@example.test' WHERE id = 2;
    SELECT setval('users_id_seq', 3);
  `);
  const migration = readFileSync(
    join(__dirname, "../migrations/008_user_nickname.sql"),
    "utf8",
  );
  await pg.exec(migration);
  await pg.exec(`
    ALTER TABLE users DROP COLUMN name, DROP COLUMN zipcode, DROP COLUMN address, DROP COLUMN detail_address;
    CREATE TABLE social_identity (
      provider text NOT NULL, subject text NOT NULL,
      user_id int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (provider, subject)
    );
    CREATE TABLE social_exchange (
      digest text PRIMARY KEY, provider text NOT NULL, frontend_origin text NOT NULL,
      challenge text NOT NULL, subject text, email text,
      expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes')
    );
  `);
});
after(() => pg.close());

test("두 소셜 제공자의 신규 가입·재로그인과 교환권 재사용 방지", async () => {
  const app = express();
  const origin = "https://example.test";
  app.use(express.json());
  app.use("/api/social", require("../route/socialRoute")(new Set([origin])));
  const { updateProfile } = require("../controller/userController");
  process.env.GOOGLE_CLIENT_ID = process.env.KAKAO_CLIENT_ID = "fixture";
  process.env.GOOGLE_CLIENT_SECRET = process.env.KAKAO_CLIENT_SECRET =
    "fixture";
  process.env.ACCESS_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET =
    "release-test-only";
  process.env.SOCIAL_CALLBACK_ORIGIN = "https://api.example.test";
  const nativeFetch = global.fetch;
  async function changeCredentials(id, email) {
    const response = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json() {
        return this;
      },
    };
    await updateProfile(
      {
        user: { id, sessionVersion: 0 },
        body: { email, password: "MaplPass1!" },
      },
      response,
    );
    return response.statusCode;
  }
  global.fetch = async (url, options) => {
    const target = String(url);
    if (
      target === "https://oauth2.googleapis.com/token" ||
      target === "https://kauth.kakao.com/oauth/token"
    ) {
      return Response.json({ access_token: "test-provider-access" });
    }
    if (target === "https://openidconnect.googleapis.com/v1/userinfo") {
      return Response.json({
        sub: "google-test",
        email_verified: true,
        email: "google@example.test",
      });
    }
    if (target === "https://kapi.kakao.com/v2/user/me") {
      return Response.json({ id: 123 });
    }
    return nativeFetch(url, options);
  };
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const base = `http://127.0.0.1:${server.address().port}/api/social`;
    async function authorize(provider, cancel = false) {
      const verifier = randomBytes(32).toString("base64url");
      const challenge = createHash("sha256")
        .update(verifier)
        .digest("base64url");
      const start = await nativeFetch(
        `${base}/${provider}/start?${new URLSearchParams({ origin, challenge })}`,
        { redirect: "manual" },
      );
      const params = new URL(start.headers.get("location")).searchParams;
      if (provider === "kakao") assert.equal(params.has("scope"), false);
      if (provider === "google")
        assert.equal(params.get("scope").split(" ").includes("email"), false);
      const state = params.get("state");
      const callbackParams = new URLSearchParams(
        cancel ? { state, error: "access_denied" } : { state, code: "fixture" },
      );
      const callback = await nativeFetch(
        `${base}/${provider}/callback?${callbackParams}`,
        { redirect: "manual" },
      );
      assert.equal(callback.status, 302);
      if (cancel) return new URL(callback.headers.get("location")).hash;
      const ticket = new URLSearchParams(
        new URL(callback.headers.get("location")).hash.slice(1),
      ).get("ticket");
      assert.ok(ticket);
      return { verifier, ticket };
    }
    const exchange = (data) =>
      nativeFetch(`${base}/exchange`, {
        method: "POST",
        headers: { Origin: origin, "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    assert.equal(await authorize("google", true), "#error=cancelled");
    for (const provider of ["google", "kakao"]) {
      const proof = await authorize(provider);
      const forged = await exchange({
        ...proof,
        verifier: randomBytes(32).toString("base64url"),
      });
      assert.equal(forged.status, 400);
      assert.deepEqual(await (await exchange(proof)).json(), {
        needsNickname: true,
      });
      for (const nickname of [
        "",
        "  ",
        "가",
        "a".repeat(13),
        "마 플",
        "Mapl_2",
        "Mapl😀",
        null,
      ]) {
        assert.equal(
          (await exchange({ ...proof, nickname })).status,
          400,
          JSON.stringify(nickname),
        );
      }
      const nicknameConflict = await exchange({
        ...proof,
        nickname: " example ",
      });
      assert.equal(nicknameConflict.status, 409);
      assert.equal(
        (await nicknameConflict.json()).message,
        "이미 사용 중인 닉네임이에요.",
      );
      const nickname = provider === "google" ? "마1" : "마플Mapl123456";
      const created = await exchange({ ...proof, nickname });
      assert.equal(created.status, 200);
      const { user } = await created.json();
      assert.equal(user.nickname, nickname);
      assert.equal(user.email, null);
      assert.equal(Object.hasOwn(user, "name"), false);
      assert.equal(Object.hasOwn(user, "address"), false);
      assert.equal(
        await changeCredentials(user.id, "new-address@example.test"),
        403,
      );
      assert.equal((await exchange(proof)).status, 400);
      const returning = await exchange(await authorize(provider));
      assert.equal((await returning.json()).user.id, user.id);
    }
    const {
      rows: [count],
    } = await query("SELECT count(*) AS n FROM asset");
    assert.equal(Number(count.n), 2);
    assert.equal(await changeCredentials(2, "GOOGLE@example.test"), 200);
    assert.equal(await changeCredentials(3, "google@example.test"), 409);
  } finally {
    global.fetch = nativeFetch;
    await new Promise((resolve) => server.close(resolve));
  }
});
