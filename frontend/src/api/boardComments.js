import { fetchWithAuth } from "./auth";

const API_URL = import.meta.env.VITE_API_URL;

async function request(
  board,
  postId,
  {
    method = "GET",
    commentId,
    content,
    isPrivate,
    authenticated = true,
    signal,
  } = {},
) {
  const url = `${API_URL}/api/${board}/${postId}/comments${commentId === undefined ? "" : `/${commentId}`}`;
  const options = { method, signal };
  if (content !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify({ content, isPrivate });
  }

  const response = await (authenticated ? fetchWithAuth : fetch)(url, options);
  if (response.status === 204) return;
  const data = await response.json().catch(() => null);
  if (import.meta.env.DEV && response.status === 404 && data === null) {
    throw new Error("댓글 API를 찾을 수 없어요. 백엔드를 재시작해 주세요.");
  }
  if (!response.ok || data === null) {
    throw new Error(
      data?.message ?? "댓글을 처리하지 못했어요. 다시 시도해 주세요.",
    );
  }
  return data;
}

export function fetchBoardComments(board, postId, authenticated, signal) {
  return request(board, postId, { authenticated, signal });
}

export function addBoardComment(board, postId, { content, isPrivate }, signal) {
  return request(board, postId, { method: "POST", content, isPrivate, signal });
}

export function updateBoardComment(
  board,
  postId,
  commentId,
  { content, isPrivate },
  signal,
) {
  return request(board, postId, {
    method: "PATCH",
    commentId,
    content,
    isPrivate,
    signal,
  });
}

export function deleteBoardComment(board, postId, commentId, signal) {
  return request(board, postId, { method: "DELETE", commentId, signal });
}
