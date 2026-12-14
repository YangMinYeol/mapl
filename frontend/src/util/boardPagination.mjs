export const BOARD_PAGE_SIZE = 10;

export function countBoardPages(data) {
  const rows = data.totalCount + (data.featuredCount ?? 0);
  return Math.max(1, Math.ceil(rows / BOARD_PAGE_SIZE));
}

export async function fetchBoardPage(url, { signal, legacyPopular = false }) {
  async function read(address) {
    const response = await fetch(address, { signal });
    if (!response.ok) throw new Error("목록을 불러오지 못했어요.");
    return response.json();
  }

  const data = await read(url);
  if (!legacyPopular || data.featuredCount != null) return data;

  const address = new URL(url, globalThis.location?.href);
  const page = Number(address.searchParams.get("page")) || 1;
  function readPage(number) {
    address.searchParams.set("page", String(number));
    return read(address.toString());
  }

  // 이전 API가 인기글과 일반글 10개를 함께 보내는 동안 페이지 경계를 이어 준다.
  const first = page === 1 ? data : await readPage(1);
  const featuredCount = first.popular?.length ?? 0;
  if (first.posts.length + featuredCount <= BOARD_PAGE_SIZE) return data;

  const firstPagePostCount = BOARD_PAGE_SIZE - featuredCount;
  const current = data.posts.slice(0, firstPagePostCount);
  const previous =
    page === 1 ? [] : (page === 2 ? first : await readPage(page - 1)).posts;

  return {
    ...data,
    featuredCount,
    posts: [...previous.slice(firstPagePostCount), ...current],
  };
}
