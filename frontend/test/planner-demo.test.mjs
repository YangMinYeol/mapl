import assert from "node:assert/strict";
import test from "node:test";
import {
  createPlannerDemo,
  finishGuestDemo,
  getDemoStorageKey,
  loadPlannerDemo,
} from "../src/demo/plannerDemo.js";
import {
  getActiveDemoProfile,
  setActiveDemoProfile,
} from "../src/demo/publicDemoProfiles.js";

function memoryStorage() {
  const entries = new Map();
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: (key) => entries.delete(key),
  };
}

test("체험에서도 지출 카테고리와 같은 이름으로 수입 카테고리를 추가할 수 없다", async () => {
  const repository = createPlannerDemo(loadPlannerDemo(null), () => {});
  await assert.rejects(
    repository.categoryApi.addAccountBookCategory({
      name: "　식비　",
      type: "income",
      colorId: 1,
    }),
    { status: 422 },
  );
});

test("익명A를 초기화하고 회원으로 로그인해도 익명B의 체험 기록이 남는다", async (t) => {
  for (const [name, value] of Object.entries({
    localStorage: memoryStorage(),
    sessionStorage: memoryStorage(),
    window: new EventTarget(),
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }

  const day = "2026-12-15";
  const saved = new Map();
  for (const [profile, content] of [
    [null, "비로그인 체험 기록"],
    ["test1", "익명A 기록"],
    ["test2", "익명B 기록"],
  ]) {
    const repository = createPlannerDemo(
      loadPlannerDemo(null, profile),
      () => {},
      profile,
    );
    await repository.memoApi.addMemo([
      { content, startDate: day, endDate: day, periodId: 1 },
    ]);
    saved.set(profile, localStorage.getItem(getDemoStorageKey(profile)));
    assert.ok(
      loadPlannerDemo(undefined, profile).memos.some(
        (memo) => memo.content === content,
      ),
    );
  }

  createPlannerDemo(
    loadPlannerDemo(undefined, "test1"),
    () => {},
    "test1",
  ).reset();
  assert.ok(
    !loadPlannerDemo(undefined, "test1").memos.some(
      (memo) => memo.source === "visitor",
    ),
  );
  assert.equal(localStorage.getItem(getDemoStorageKey()), saved.get(null));
  assert.equal(
    localStorage.getItem(getDemoStorageKey("test2")),
    saved.get("test2"),
  );
  const resetProfile = localStorage.getItem(getDemoStorageKey("test1"));

  setActiveDemoProfile("test2");
  finishGuestDemo();
  assert.equal(getActiveDemoProfile(), null);
  assert.equal(localStorage.getItem(getDemoStorageKey()), null);
  assert.equal(localStorage.getItem(getDemoStorageKey("test1")), resetProfile);
  assert.equal(
    localStorage.getItem(getDemoStorageKey("test2")),
    saved.get("test2"),
  );
});
