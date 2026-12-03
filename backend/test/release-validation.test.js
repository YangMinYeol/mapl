const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");
const { PGlite } = require("@electric-sql/pglite");

const pg = new PGlite();
const dbPath = require.resolve("../db");
async function query(sql, args) {
  const result = await pg.query(sql, args);
  return { rows: result.rows, rowCount: result.affectedRows ?? result.rows.length };
}
require.cache[dbPath] = {
  id: dbPath, filename: dbPath, loaded: true, exports: { query },
};
const ledger = require("../controller/accountBookController");
const users = require("../controller/userController");

before(() => pg.exec(`
  CREATE TABLE users (id int PRIMARY KEY, role text);
  CREATE TABLE owned_record (user_id int REFERENCES users(id) ON DELETE CASCADE);
  INSERT INTO users VALUES (1, 'admin'), (2, 'user');
  INSERT INTO owned_record VALUES (1), (2);
`));
after(() => pg.close());

function response() {
  return { code: 200, status(code) { this.code = code; return this; }, json() { return this; } };
}

test("거래 등록과 수정에서 빈 내용과 잘못된 금액을 거절한다", async () => {
  for (const handler of [ledger.addAccountBookItem, ledger.updateAccountBookItem]) {
    for (const body of [{ content: " ", amount: 1000 }, { content: "교통", amount: 0 },
      { content: "교통", amount: -1 }, { content: "교통", amount: 100000001 }]) {
      const res = response();
      await handler({ body, user: { id: 2 } }, res);
      assert.equal(res.code, 400);
    }
  }
});

test("관리자 계정은 유지하고 일반 회원 탈퇴의 연쇄 삭제를 보존한다", async () => {
  const admin = response();
  await users.deleteAccount({ user: { id: 1 } }, admin);
  assert.equal(admin.code, 403);
  const member = response();
  await users.deleteAccount({ user: { id: 2 } }, member);
  assert.equal(member.code, 200);
  const result = await query("SELECT user_id FROM owned_record");
  assert.deepEqual(result.rows, [{ user_id: 1 }]);
});

test("지원하지 않는 회원 중복 검사 필드는 거절한다", async () => {
  const res = response();
  await users.checkUserIdOrEmail({ body: { field: "unsupported", value: "example" } }, res);
  assert.equal(res.code, 400);
});
