import { BOARD_TYPE } from "../constants/board";
import { REPORT_TYPE_MAP, STATUS_LABEL_MAP } from "../constants/report";

export const initialBoardQuery = {
  q: "",
  sort: "new",
  type: "",
  status: "",
  page: 1,
};

export function readBoardLocation(search) {
  const params = new URLSearchParams(search);
  const requestedBoard = params.get("board");
  const board = Object.values(BOARD_TYPE).includes(requestedBoard)
    ? requestedBoard
    : BOARD_TYPE.NOTICE;
  const sort = params.get("sort");
  const type = params.get("type");
  const status = params.get("status");
  const page = Number(params.get("page"));
  return {
    board,
    isDemo: params.get("from") === "demo",
    query: {
      q: (params.get("q") ?? "").slice(0, 150),
      sort:
        sort === "old" || (sort === "popular" && board === BOARD_TYPE.FREE)
          ? sort
          : "new",
      type:
        board === BOARD_TYPE.REPORT && Object.hasOwn(REPORT_TYPE_MAP, type)
          ? type
          : "",
      status:
        board === BOARD_TYPE.REPORT && Object.hasOwn(STATUS_LABEL_MAP, status)
          ? status
          : "",
      page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    },
  };
}

export function boardSearch(board, query, isDemo = false) {
  const params = new URLSearchParams();
  if (isDemo) params.set("from", "demo");
  if (board !== BOARD_TYPE.NOTICE) params.set("board", board);
  for (const [key, value] of Object.entries(initialBoardQuery)) {
    if (query[key] !== value) params.set(key, query[key]);
  }
  const result = params.toString();
  return result ? `?${result}` : "";
}
