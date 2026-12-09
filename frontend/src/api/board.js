import { BOARD_TYPE } from "../constants/board";
import { fetchWithAuth } from "./auth";
import calendarSample from "../assets/landing/calendar-memo-preview.png";
import memoSample from "../assets/landing/memo.webp";
import ledgerSample from "../assets/landing/ledger.webp";
import readingSample from "../assets/landing/window-reading.jpg";

const API_URL = import.meta.env.VITE_API_URL;
const sampleImages = {
  "/sample-images/calendar": calendarSample,
  "/sample-images/memo": memoSample,
  "/sample-images/ledger": ledgerSample,
  "/sample-images/window": readingSample,
};

export function resolveBoardImageUrl(src) {
  if (Object.hasOwn(sampleImages, src)) return sampleImages[src];
  return src.startsWith("http") ? src : `${API_URL}${src}`;
}

async function mutateBoard(url, options, fallback) {
  const response = await fetchWithAuth(url, options);
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.message ?? fallback);
  }
}

export function saveBoardPost(
  board,
  { postId, title, content, type, pinned, retainedImages, pendingImages },
) {
  const body = new FormData();
  body.append("title", title);
  body.append("content", content);
  body.append("contentFormat", "markdown");
  if (board === BOARD_TYPE.NOTICE) body.append("pinned", String(pinned));
  if (board === BOARD_TYPE.REPORT) body.append("type", type);
  for (const url of retainedImages) body.append("serverImages", url);
  for (const [token, { file }] of pendingImages) {
    body.append("inlineImageIds", token);
    body.append("newImages", file);
  }

  const url = `${API_URL}/api/${board}${postId == null ? "" : `/${postId}`}`;
  return mutateBoard(
    url,
    { method: postId == null ? "POST" : "PUT", body },
    "게시글을 저장하지 못했어요. 다시 시도해 주세요.",
  );
}

export function deleteBoardPost(board, postId) {
  return mutateBoard(
    `${API_URL}/api/${board}/${postId}`,
    { method: "DELETE" },
    "게시글을 삭제하지 못했어요.",
  );
}

export function updateReportStatus(postId, status) {
  return mutateBoard(
    `${API_URL}/api/report/${postId}/status`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    },
    "오류 보고 상태를 변경하지 못했어요.",
  );
}

export function updateNoticePin(postId, pinned) {
  return mutateBoard(
    `${API_URL}/api/notice/${postId}/pin`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinned }),
    },
    "공지 고정 상태를 변경하지 못했어요.",
  );
}
