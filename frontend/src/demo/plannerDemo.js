import { addMonths, endOfMonth, format, startOfMonth } from "date-fns";
import {
  getAccountBookSnapshot,
  getCategoryNameKey,
} from "../util/accountBookUtil.js";
import {
  formatDateYYYYMMDD,
  getCalendarRange,
  setDateByPeriod,
} from "../util/dateUtil.js";
import { DEFAULT_COLOR_ID } from "../util/util.js";
import {
  publicDemoProfiles,
  setActiveDemoProfile,
} from "./publicDemoProfiles.js";

const demoStorageKey = "mapl:planner-demo:v1";
// 비로그인 체험과 공개 시연 계정마다 별도의 브라우저 저장 공간을 사용한다.
export const getDemoStorageKey = (profile) =>
  profile ? `${demoStorageKey}:${profile}` : demoStorageKey;
export const DEMO_RESET_EVENT = "mapl:demo-reset";
const demoUser = { id: "demo" };
const demoPeriods = ["Day", "Week", "Month", "Year", "Other"].map(
  (name, index) => ({ id: index + 1, name }),
);
export const demoColors = [
  "#a8c5b2",
  "#e8b7bf",
  "#b9cce6",
  "#e7c5a5",
  "#c9d5a9",
  "#d6bae2",
  "#a6cfd0",
  "#ebd49a",
  "#b7bfe5",
  "#d7beb4",
].map((hex, index) => ({ id: index + 1, hex }));
const demoCategories = [
  ["식비", "expense"],
  ["교통", "expense"],
  ["도서", "expense"],
  ["생활용품", "expense"],
  ["문화생활", "expense"],
  ["급여", "income"],
  ["부수입", "income"],
  ["환급", "income"],
].map(([name, type], index) => ({
  id: index + 1,
  name,
  type,
  colorId: index + 1,
  colorHex: demoColors[index].hex,
  isDefault: index === 0 || index === 5,
}));

const getColor = (id) =>
  demoColors.find((color) => color.id === id) ??
  demoColors[DEFAULT_COLOR_ID - 1];

export function discardPlannerDemo(profile) {
  localStorage.removeItem(getDemoStorageKey(profile));
  window.dispatchEvent(new Event(DEMO_RESET_EVENT));
}

// 회원 로그인 후 비로그인 체험만 비운다. 공개 시연 기록은 같은 계정으로 다시 들어올 때 사용한다.
export function finishGuestDemo() {
  discardPlannerDemo();
  setActiveDemoProfile(null);
}

function memoRecord(input, id, source) {
  const color = getColor(input.colorId);
  return {
    ...input,
    id,
    source,
    colorId: color.id,
    colorHex: color.hex,
    allday: input.allDay ?? true,
    isLinked: false,
    link: id,
    completed: input.completed ?? false,
  };
}

function ledgerRecord(input, id, source, categories = demoCategories) {
  const category = categories.find(
    (entry) => entry.id === input.categoryId && entry.type === input.type,
  );
  if (!category) throw new Error("거래 카테고리를 선택해 주세요.");
  const { name: categoryName, colorId, colorHex } = category;
  const occurredAt = input.hasTime
    ? format(new Date(input.occurredAt), "yyyy-MM-dd'T'HH:mm:ss")
    : input.occurredAt;
  const day = occurredAt.slice(0, 10);
  return {
    ...input,
    id,
    source,
    categoryName,
    colorId,
    colorHex,
    occurredAt: input.hasTime ? occurredAt : `${day}T00:00:00`,
    occurredDate: input.hasTime ? null : day,
  };
}

function seedDemo(today = new Date()) {
  const day = formatDateYYYYMMDD(today);
  const month = day.slice(0, 7);
  const memos = [];
  const transactions = [];
  let nextId = 1;
  const dayMemos = [
    "아침 산책",
    "팀 미팅 자료 준비",
    "도서관에 책 반납",
    "저녁 장보기",
    "친구와 점심",
  ];
  const dayTransactions = [
    "점심 식사",
    "교통카드 충전",
    "이번 달 읽을 책",
    "주방용품 구입",
    "전시 예매",
    "정기 급여",
    "작업 정산",
    "교통비 환급",
  ];
  function addMemo(content, periodId, date, colorId) {
    const dates = setDateByPeriod(demoPeriods[periodId - 1], date);
    memos.push(
      memoRecord(
        { content, periodId, colorId, ...dates, createdAt: day },
        nextId++,
        "sample",
      ),
    );
  }
  function addTransaction(date, index) {
    const category = demoCategories[index];
    transactions.push(
      ledgerRecord(
        {
          type: category.type,
          categoryId: category.id,
          content: dayTransactions[index],
          amount: [18000, 12000, 24000, 16800, 32000, 2460000, 180000, 24400][
            index
          ],
          occurredAt: date,
          hasTime: false,
        },
        nextId++,
        "sample",
      ),
    );
  }
  const seededMonths = [];
  for (const offset of [-1, 0, 1]) {
    const sampleMonth = addMonths(today, offset);
    const monthKey = formatDateYYYYMMDD(sampleMonth).slice(0, 7);
    seededMonths.push(monthKey);
    for (let i = 1; i <= endOfMonth(sampleMonth).getDate(); i++) {
      if (
        (monthKey === month && i === today.getDate()) ||
        i % 7 === 2 ||
        i % 7 === 5
      )
        continue;
      const date = `${monthKey}-${String(i).padStart(2, "0")}`;
      addMemo(
        dayMemos[i % dayMemos.length],
        1,
        date,
        (i % demoColors.length) + 1,
      );
      addTransaction(date, i % 5);
    }
  }
  dayMemos.forEach((content, index) => addMemo(content, 1, day, index + 1));
  [
    "이번 주 계획 점검",
    "이번 달 예산 돌아보기",
    "올해 읽을 책 24권",
    "독립서점 지도 만들기",
  ].forEach((content, index) => addMemo(content, index + 2, day, index + 1));
  dayTransactions.forEach((_, index) => addTransaction(day, index));
  return {
    memos,
    transactions,
    nextId,
    seededMonths,
    categories: demoCategories,
  };
}

function seedPublicDemo(profile, today = new Date()) {
  const {
    memos: phrases,
    periods,
    categories: entries,
  } = publicDemoProfiles[profile];
  const categories = entries.map(([name, type], index) => ({
    ...demoCategories[index],
    name,
    type,
  }));
  const memos = [];
  const transactions = [];
  const seededMonths = [];
  const todayDate = formatDateYYYYMMDD(today);
  let nextId = 1;

  function addMemo(
    content,
    periodId,
    date,
    colorId,
    sampleMonth,
    completed = false,
  ) {
    memos.push(
      memoRecord(
        {
          content,
          periodId,
          ...setDateByPeriod(demoPeriods[periodId - 1], date),
          colorId,
          completed,
          sampleMonth,
          createdAt: date,
        },
        nextId++,
        "sample",
      ),
    );
  }

  function addTransaction(index, date, variant) {
    const [, type, labels, amount] = entries[index];
    if (date > todayDate) return;
    transactions.push(
      ledgerRecord(
        {
          type,
          categoryId: categories[index].id,
          content: labels[variant % labels.length],
          amount: type === "income" ? amount : amount + (variant % 5) * 1300,
          occurredAt: date,
          hasTime: false,
        },
        nextId++,
        "sample",
        categories,
      ),
    );
  }

  if (profile === "mapldemo") {
    for (const year of [2026, 2027]) {
      for (let index = 0; index < 12; index++) {
        const month = `${year}-${String(index + 1).padStart(2, "0")}`;
        const variant = (year - 2026) * 12 + index;
        seededMonths.push(month);
        addMemo(periods[1], 3, month + "-01", 4, month);
        addMemo(phrases[variant % phrases.length], 1, month + "-08", 2, month);
        addMemo(
          phrases[(variant + 3) % phrases.length],
          1,
          month + "-19",
          3,
          month,
        );
        for (const [day, category] of [
          [5, 5],
          [12, variant % 5],
          [22, (variant + 2) % 5],
        ]) {
          const [, type, labels, amount] = entries[category];
          transactions.push(
            ledgerRecord(
              {
                type,
                categoryId: categories[category].id,
                content: labels[variant % labels.length],
                amount,
                occurredAt: `${month}-${String(day).padStart(2, "0")}`,
                hasTime: false,
              },
              nextId++,
              "sample",
              categories,
            ),
          );
        }
      }
      addMemo(periods[2], 4, `${year}-01-01`, 5);
    }
    return { memos, transactions, nextId, seededMonths, categories };
  }

  for (let offset = -5; offset <= 0; offset++) {
    const date = addMonths(startOfMonth(today), offset);
    const month = formatDateYYYYMMDD(date).slice(0, 7);
    const dayOfMonth = (value) => `${month}-${String(value).padStart(2, "0")}`;
    seededMonths.push(month);
    for (let day = 1; day <= endOfMonth(date).getDate(); day++) {
      if (day % 7 === 2 || day % 7 === 6) continue;
      const variant = day + (offset + 5) * 7;
      const dayDate = dayOfMonth(day);
      addMemo(
        phrases[variant % phrases.length],
        1,
        dayDate,
        (variant % demoColors.length) + 1,
        month,
        day % 3 === 0,
      );
      addTransaction(variant % 5, dayDate, variant);
      if (day % 3 === 1) {
        addMemo(
          phrases[(variant + 11) % phrases.length],
          1,
          dayDate,
          ((variant + 4) % demoColors.length) + 1,
          month,
        );
        addTransaction((variant + 2) % 5, dayDate, variant + 1);
      }
    }
    [1, 8, 15, 22].forEach((day, index) =>
      addMemo(
        index === 0
          ? periods[0]
          : phrases[(index * 5 + offset + 5) % phrases.length],
        2,
        dayOfMonth(day),
        index + 2,
        month,
      ),
    );
    addMemo(periods[1], 3, dayOfMonth(1), 4, month);
    [1, 12, 24].forEach((day, index) =>
      addTransaction(index + 5, dayOfMonth(day), index),
    );
  }
  if (
    !memos.some(
      ({ periodId, startDate }) => periodId === 1 && startDate === todayDate,
    )
  ) {
    addMemo(phrases[0], 1, todayDate, 2, todayDate.slice(0, 7));
  }
  addMemo(periods[2], 4, todayDate, 5);
  addMemo(periods[3], 5, todayDate, 6);
  return { memos, transactions, nextId, seededMonths, categories };
}

function readDemoStorage(profile) {
  try {
    return localStorage.getItem(getDemoStorageKey(profile));
  } catch {
    return undefined;
  }
}

// 사용자가 지운 예시가 되살아나지 않도록 기록이 비어 있어도 이미 채운 달은 건너뛴다.
export function loadPlannerDemo(raw, profile = null) {
  const seed = profile ? seedPublicDemo(profile) : seedDemo();
  if (raw === undefined) raw = readDemoStorage(profile);
  try {
    const data = raw ? JSON.parse(raw) : null;
    if (
      Array.isArray(data?.memos) &&
      Array.isArray(data.transactions) &&
      Number.isSafeInteger(data.nextId)
    ) {
      const existingMonths = data.seededMonths ?? [
        data.transactions
          .find((record) => record.source === "sample")
          ?.occurredAt.slice(0, 7) ??
          formatDateYYYYMMDD(new Date()).slice(0, 7),
      ];
      const missingMonths = new Set(
        seed.seededMonths.filter((month) => !existingMonths.includes(month)),
      );
      let nextId = data.nextId;
      const memos = seed.memos
        .filter((record) =>
          missingMonths.has(
            record.sampleMonth ??
              (record.periodId === 1 ? record.startDate.slice(0, 7) : null),
          ),
        )
        .map((record) => memoRecord(record, nextId++, "sample"));
      const categories = data.categories ?? demoCategories;
      const transactions = seed.transactions
        .filter((record) => missingMonths.has(record.occurredAt.slice(0, 7)))
        .map((record) => {
          // 예시에 쓰인 카테고리를 삭제했다면 같은 수입·지출 유형의 기본 항목으로 옮긴다.
          const category =
            categories.find((entry) => entry.id === record.categoryId) ??
            categories.find(
              (entry) => entry.isDefault && entry.type === record.type,
            );
          return ledgerRecord(
            { ...record, categoryId: category.id },
            nextId++,
            "sample",
            categories,
          );
        });
      return {
        memos: [...data.memos, ...memos],
        transactions: [...data.transactions, ...transactions],
        nextId,
        categories,
        seededMonths: [...existingMonths, ...missingMonths],
      };
    }
  } catch {
    // 손상된 데이터나 브라우저 저장 제한이 있어도 예시 화면은 열 수 있다.
  }
  return seed;
}

function filterDemoTransactions(records, start, end) {
  return records.filter(({ occurredAt }) => {
    const day = occurredAt.slice(0, 10);
    return (!start || day >= start) && (!end || day <= end);
  });
}

export function createPlannerDemo(initial, onChange, profile = null) {
  let data = initial;
  let storedSnapshot = readDemoStorage(profile);

  function syncStorage() {
    const latest = readDemoStorage(profile);
    if (latest === storedSnapshot) return false;
    storedSnapshot = latest;
    data = loadPlannerDemo(latest, profile);
    onChange(data, { external: true });
    return true;
  }

  function save(next) {
    // 다른 탭에서 먼저 바꾼 기록을 읽은 뒤 현재 요청으로 덮어쓰지 않도록 중단한다.
    if (syncStorage())
      throw new Error(
        "다른 탭에서 체험 기록이 바뀌었어요. 최신 기록을 확인해 주세요.",
      );
    const snapshot = JSON.stringify(next);
    try {
      localStorage.setItem(getDemoStorageKey(profile), snapshot);
    } catch {
      throw new Error(
        "브라우저에 체험 기록을 저장하지 못했어요. 저장 공간이나 브라우저 설정을 확인해 주세요.",
      );
    }
    storedSnapshot = snapshot;
    data = next;
    onChange(next);
  }

  function changeRecord(collection, id, change) {
    save({
      ...data,
      [collection]: data[collection].map((record) =>
        record.id === id ? change(record) : record,
      ),
    });
  }

  function removeRecord(collection, id) {
    save({
      ...data,
      [collection]: data[collection].filter((record) => record.id !== id),
    });
  }

  const memoApi = {
    async fetchDashboardMemos(_userId, day) {
      return data.memos.filter(
        ({ startDate, endDate, periodId }) =>
          periodId === 5 || (startDate <= day && endDate >= day),
      );
    },
    async fetchCalendarMemos(_userId, month) {
      const { start, end } = getCalendarRange(month);
      return data.memos.filter(
        ({ startDate, endDate }) =>
          startDate && endDate >= start && startDate <= end,
      );
    },
    async addMemo(inputs) {
      const added = inputs.map((input, index) =>
        memoRecord(
          {
            ...input,
            createdAt: new Date().toISOString(),
          },
          data.nextId + index,
          "visitor",
        ),
      );
      save({
        ...data,
        nextId: data.nextId + added.length,
        memos: [...data.memos, ...added],
      });
    },
    async updateMemo(input) {
      changeRecord("memos", input.id, (record) =>
        memoRecord({ ...record, ...input }, record.id, record.source),
      );
    },
    async deleteMemo(id) {
      removeRecord("memos", id);
    },
    async setMemoCompletion(id, completed) {
      changeRecord("memos", id, (record) => ({ ...record, completed }));
    },
    async postponeMemo({
      memoId,
      startDate,
      endDate,
      expectedStartDate,
      expectedEndDate,
    }) {
      const memo = data.memos.find(({ id }) => id === memoId);
      if (
        !memo ||
        memo.startDate !== expectedStartDate ||
        memo.endDate !== expectedEndDate
      ) {
        throw Object.assign(
          new Error("메모 일정이 바뀌었어요. 최신 목록을 확인해 주세요."),
          { status: 409 },
        );
      }
      changeRecord("memos", memoId, (record) => ({
        ...record,
        startDate,
        endDate,
      }));
    },
  };
  const ledgerApi = {
    async fetchDashboardAccountBooks(_userId, start, end) {
      return filterDemoTransactions(data.transactions, start, end);
    },
    async fetchCalendarAccountBooks(_userId, month) {
      const { start, end } = getCalendarRange(month);
      return filterDemoTransactions(data.transactions, start, end);
    },
    async addAccountBookItem(input) {
      const record = ledgerRecord(
        input,
        data.nextId,
        "visitor",
        data.categories,
      );
      save({
        ...data,
        nextId: data.nextId + 1,
        transactions: [...data.transactions, record],
      });
    },
    async editAccountBookItem(input) {
      const { expected, ...change } = input;
      const record = data.transactions.find(({ id }) => id === change.itemId);
      const snapshot = record && getAccountBookSnapshot(record);
      if (
        !snapshot ||
        Object.keys(snapshot).some((key) => snapshot[key] !== expected[key])
      ) {
        throw Object.assign(
          new Error(
            "다른 화면에서 거래가 바뀌었어요. 최신 내역을 확인해 주세요.",
          ),
          { status: 409 },
        );
      }
      changeRecord("transactions", change.itemId, (record) =>
        ledgerRecord(
          { ...record, ...change },
          record.id,
          record.source,
          data.categories,
        ),
      );
    },
    async deleteAccountBookItem(id) {
      removeRecord("transactions", id);
    },
  };

  function saveCategories(categories, replacedId, replacementId = replacedId) {
    const transactions = data.transactions.map((record) =>
      record.categoryId === replacedId
        ? ledgerRecord(
            { ...record, categoryId: replacementId },
            record.id,
            record.source,
            categories,
          )
        : record,
    );
    save({ ...data, categories, transactions });
  }

  function checkCategoryName(name, existing) {
    const key = getCategoryNameKey(name);
    if (existing && getCategoryNameKey(existing.name) === key) return;
    if (
      data.categories.some(
        (category) => getCategoryNameKey(category.name) === key,
      )
    ) {
      throw Object.assign(new Error("이미 사용 중인 카테고리 이름이에요."), {
        status: 422,
      });
    }
  }

  const categoryApi = {
    async addAccountBookCategory({ name, type, colorId }) {
      if (
        data.categories.filter((category) => category.type === type).length >=
        20
      ) {
        throw new Error("카테고리는 유형별로 최대 20개까지 추가할 수 있어요.");
      }
      checkCategoryName(name);
      const category = {
        id: data.nextId,
        name: name.trim(),
        type,
        colorId,
        colorHex: getColor(colorId).hex,
      };
      save({
        ...data,
        categories: [...data.categories, category],
        nextId: data.nextId + 1,
      });
    },
    async updateAccountBookCategory({ id, name, colorId }) {
      const existing = data.categories.find((category) => category.id === id);
      if (!existing) throw new Error("수정할 카테고리를 찾지 못했어요.");
      checkCategoryName(name, existing);
      const categories = data.categories.map((category) =>
        category.id === id
          ? {
              ...category,
              name: name.trim(),
              colorId,
              colorHex: getColor(colorId).hex,
            }
          : category,
      );
      saveCategories(categories, id);
    },
    async deleteAccountBookCategory(_userId, type, id) {
      const target = data.categories.find(
        (category) => category.id === id && category.type === type,
      );
      if (!target || target.isDefault)
        throw new Error("기본 카테고리는 삭제할 수 없어요.");
      const fallback = data.categories.find(
        (category) => category.type === type && category.isDefault,
      );
      saveCategories(
        data.categories.filter((category) => category.id !== id),
        id,
        fallback.id,
      );
    },
    async reorderAccountBookCategory(order) {
      const positions = new Map(
        order.map(({ id, sortOrder }) => [id, sortOrder]),
      );
      const ordered = data.categories
        .filter(({ id }) => positions.has(id))
        .sort((a, b) => positions.get(a.id) - positions.get(b.id));
      let index = 0;
      save({
        ...data,
        categories: data.categories.map((category) =>
          positions.has(category.id) ? ordered[index++] : category,
        ),
      });
    },
  };

  return {
    memoApi,
    ledgerApi,
    categoryApi,
    demoUser,
    demoPeriods,
    syncStorage,
    reset: () => save(loadPlannerDemo(null, profile)),
  };
}
