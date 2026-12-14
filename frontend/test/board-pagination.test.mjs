import assert from "node:assert/strict";
import test from "node:test";
import {
  countBoardPages,
  fetchBoardPage,
} from "../src/util/boardPagination.mjs";

const url = (page) => `https://mapl.test/api/free?page=${page}`;

test("이전 API를 사용해도 인기글을 포함해 페이지당 최대 10개를 표시한다", async (t) => {
  const ordinary = Array.from({ length: 24 }, (_, index) => ({
    id: index + 1,
  }));
  const popular = ordinary.slice(10, 15);
  t.mock.method(globalThis, "fetch", async (address) => {
    const page = Number(new URL(address).searchParams.get("page"));
    return Response.json({
      posts: ordinary.slice((page - 1) * 10, page * 10),
      popular: page === 1 ? popular : [],
      totalCount: ordinary.length,
    });
  });
  const pages = [];
  for (const page of [1, 2, 3]) {
    const result = await fetchBoardPage(url(page), { legacyPopular: true });
    assert.equal(countBoardPages(result), 3);
    assert.equal(
      result.posts.length + result.popular.length,
      page === 3 ? 9 : 10,
    );
    pages.push(result);
  }

  assert.deepEqual(pages[0].popular, popular);
  assert.deepEqual(
    pages.flatMap(({ posts }) => posts),
    ordinary,
  );
});

test("새 API 응답은 별도 페이지 요청 없이 사용한다", async (t) => {
  const data = { posts: [], popular: [], featuredCount: 4, totalCount: 10 };
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json(data),
  );

  assert.deepEqual(await fetchBoardPage(url(2), { legacyPopular: true }), data);
  assert.equal(fetch.mock.callCount(), 1);
});
