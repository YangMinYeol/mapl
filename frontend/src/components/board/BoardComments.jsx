import { useEffect, useId, useRef, useState } from "react";
import { faLock } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  addBoardComment,
  deleteBoardComment,
  fetchBoardComments,
  updateBoardComment,
} from "../../api/boardComments";
import BusyButton from "../common/BusyButton";
import AdminBadge from "../common/AdminBadge";
import { useDelayedBusy } from "../../hooks/useDelayedBusy";
import { BOARD_TYPE } from "../../constants/board";
import { useModal } from "../../context/ModalContext";
import { getActionError } from "../../util/error";
import BoardTime, { useBoardClock } from "./BoardTime";

const MAX_LENGTH = 500;

function CommentForm({
  value,
  onChange,
  onSubmit,
  onCancel,
  busy,
  submitting,
  unchanged = false,
  isReport,
}) {
  const inputId = useId();
  const editing = Boolean(onCancel);
  return (
    <form
      className="board-comment-form"
      onSubmit={onSubmit}
      aria-busy={submitting}
    >
      <label className="sr-only" htmlFor={inputId}>
        {editing ? "댓글 수정" : "댓글 내용"}
      </label>
      <textarea
        id={inputId}
        className="mapl-input"
        placeholder={editing ? undefined : "댓글을 남겨 보세요."}
        rows={editing ? 2 : 3}
        maxLength={MAX_LENGTH}
        value={value.content}
        onChange={(event) =>
          onChange({ ...value, content: event.target.value })
        }
        autoFocus={editing}
        disabled={busy}
      />
      <div className="board-comment-form-actions">
        <label className="board-comment-privacy">
          <input
            type="checkbox"
            checked={value.isPrivate}
            aria-describedby={
              value.isPrivate ? `${inputId}-privacy` : undefined
            }
            onChange={(event) =>
              onChange({ ...value, isPrivate: event.target.checked })
            }
            disabled={busy}
          />
          비밀 댓글
        </label>
        <span className="board-comment-length">
          {value.content.length} / {MAX_LENGTH}
        </span>
        {editing && (
          <button
            type="button"
            className="mapl-button mapl-button-outline"
            onClick={onCancel}
            disabled={busy}
          >
            취소
          </button>
        )}
        <BusyButton
          type="submit"
          className="mapl-button"
          busy={submitting}
          disabled={busy || unchanged || !value.content.trim()}
        >
          {editing ? "저장" : "댓글 등록"}
        </BusyButton>
      </div>
      {value.isPrivate && (
        <p id={`${inputId}-privacy`} className="board-comments-message">
          {isReport
            ? "제보 작성자와 관리자만 볼 수 있어요."
            : "댓글 작성자, 게시글 작성자, 관리자만 볼 수 있어요."}
        </p>
      )}
    </form>
  );
}

const EMPTY_DRAFT = { content: "", isPrivate: false };

export default function BoardComments({
  board,
  post,
  user,
  prefetchedComments,
  isDemo,
}) {
  const now = useBoardClock();
  const postId = post.id;
  const userId = user?.id;
  const isReport = board === BOARD_TYPE.REPORT;
  const canWrite = Boolean(
    userId && (!isReport || post.userId === userId || user.role === "admin"),
  );
  const headingId = useId();
  const { openConfirm, notify } = useModal();
  const mutation = useRef(null);
  const [comments, setComments] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [editing, setEditing] = useState(null);
  const [actionPending, setActionPending] = useState(null);
  const busy = Boolean(actionPending);
  const showSkeleton = useDelayedBusy(comments === null && !loadError);

  useEffect(() => {
    const request = new AbortController();
    async function loadComments() {
      const prefetched = retry === 0 ? await prefetchedComments : null;
      if (request.signal.aborted || prefetched) return prefetched;
      return fetchBoardComments(board, postId, Boolean(userId), request.signal);
    }
    loadComments()
      .then((result) => {
        if (!request.signal.aborted) setComments(result);
      })
      .catch((error) => {
        if (!request.signal.aborted) {
          setLoadError(
            error instanceof TypeError
              ? "댓글을 불러오지 못했어요."
              : error.message,
          );
        }
      });
    return () => request.abort();
  }, [board, postId, retry, userId, prefetchedComments]);

  useEffect(() => () => mutation.current?.abort(), []);

  async function runMutation(kind, action, propagateError = false) {
    if (mutation.current) return;
    const request = new AbortController();
    mutation.current = request;
    setActionPending(kind);
    try {
      await action(request.signal);
    } catch (error) {
      if (request.signal.aborted) return;
      if (propagateError) throw error;
      const fallback =
        kind === "add"
          ? "댓글을 등록하지 못했어요."
          : "댓글을 수정하지 못했어요.";
      const message = getActionError(error, fallback);
      if (message) notify(message, "error");
    } finally {
      mutation.current = null;
      if (!request.signal.aborted) setActionPending(null);
    }
  }

  function addComment(event) {
    event.preventDefault();
    if (!canWrite || !draft.content.trim()) return;
    runMutation("add", async (signal) => {
      const comment = await addBoardComment(board, postId, draft, signal);
      if (signal.aborted) return;
      setComments((current) => [...current, comment]);
      setDraft(EMPTY_DRAFT);
    });
  }

  function saveComment(event) {
    event.preventDefault();
    if (!editing?.content.trim()) return;
    runMutation("edit", async (signal) => {
      const updated = await updateBoardComment(
        board,
        postId,
        editing.id,
        editing,
        signal,
      );
      if (signal.aborted) return;
      setComments((current) =>
        current.map((comment) =>
          comment.id === updated.id ? updated : comment,
        ),
      );
      setEditing(null);
    });
  }

  function removeComment(commentId) {
    openConfirm(
      "댓글을 삭제할까요?",
      "삭제한 댓글은 되돌릴 수 없어요.",
      () =>
        runMutation(
          "delete",
          async (signal) => {
            await deleteBoardComment(board, postId, commentId, signal);
            if (!signal.aborted)
              setComments((current) =>
                current.filter((comment) => comment.id !== commentId),
              );
          },
          true,
        ),
      undefined,
      {
        yes: "삭제",
        pending: true,
        danger: true,
        onError: (error) => {
          const message = getActionError(
            error,
            "댓글을 삭제하지 못했어요. 다시 시도해 주세요.",
          );
          if (message) notify(message, "error");
        },
      },
    );
  }

  return (
    <section className="board-comments" aria-labelledby={headingId}>
      <h2 id={headingId}>댓글 {comments && <span>{comments.length}</span>}</h2>
      {loadError ? (
        <div className="board-comments-feedback">
          <p role="status">{loadError}</p>
          <button
            type="button"
            className="mapl-button mapl-button-outline"
            onClick={() => {
              setLoadError("");
              setRetry((value) => value + 1);
            }}
          >
            다시 시도
          </button>
        </div>
      ) : comments === null ? (
        showSkeleton ? (
          <>
            <span className="sr-only" role="status">
              댓글을 불러오는 중이에요.
            </span>
            <div className="board-comment" aria-hidden="true">
              <span className="board-comment-skeleton board-comment-skeleton-byline" />
              <span className="board-comment-skeleton board-comment-skeleton-body" />
            </div>
          </>
        ) : null
      ) : (
        <>
          {comments.length > 0 ? (
            <ul className="board-comment-list">
              {comments.map((comment, index) => {
                if (comment.hidden)
                  return (
                    <li key={`hidden-${index}`} className="board-comment">
                      <p className="board-comments-message">
                        <FontAwesomeIcon icon={faLock} aria-hidden="true" />{" "}
                        비밀 댓글입니다.
                      </p>
                    </li>
                  );
                const isAuthor = user?.id === comment.userId;
                const canDelete = isAuthor || user?.role === "admin";
                const isEditing = editing?.id === comment.id;
                return (
                  <li key={comment.id} className="board-comment">
                    <div className="board-comment-header">
                      <div className="board-comment-byline">
                        <strong className="inline-flex items-center">
                          {comment.isAdmin && <AdminBadge />}
                          <span>{comment.name || "사용자"}</span>
                        </strong>
                        <BoardTime value={comment.createdAt} now={now} />
                        {comment.updatedAt && <span>수정됨</span>}
                        {comment.isPrivate && (
                          <span className="board-status board-comment-private-tag">
                            <FontAwesomeIcon icon={faLock} aria-hidden="true" />{" "}
                            비밀 댓글
                          </span>
                        )}
                      </div>
                      {!isEditing && canDelete && (
                        <div className="board-comment-tools">
                          {isAuthor && (
                            <button
                              type="button"
                              className="mapl-button mapl-button-outline"
                              disabled={busy || Boolean(editing)}
                              onClick={() => {
                                setEditing({
                                  id: comment.id,
                                  content: comment.content,
                                  isPrivate: comment.isPrivate,
                                });
                              }}
                            >
                              수정
                            </button>
                          )}
                          <button
                            type="button"
                            className="mapl-button mapl-button-danger"
                            disabled={busy || Boolean(editing)}
                            onClick={() => removeComment(comment.id)}
                          >
                            삭제
                          </button>
                        </div>
                      )}
                    </div>
                    {isEditing ? (
                      <CommentForm
                        value={editing}
                        onChange={setEditing}
                        isReport={isReport}
                        onSubmit={saveComment}
                        onCancel={() => setEditing(null)}
                        busy={busy}
                        submitting={actionPending === "edit"}
                        unchanged={
                          editing.content.trim() === comment.content &&
                          editing.isPrivate === comment.isPrivate
                        }
                      />
                    ) : (
                      <p className="board-comment-content">{comment.content}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="board-comments-message">아직 댓글이 없어요.</p>
          )}
          {canWrite ? (
            <CommentForm
              value={draft}
              onChange={setDraft}
              onSubmit={addComment}
              busy={busy}
              submitting={actionPending === "add"}
              isReport={isReport}
            />
          ) : (
            <p className="board-comments-message">
              {isDemo
                ? "댓글을 남기려면 실제 계정으로 로그인해 주세요."
                : isReport
                  ? "제보 작성자와 관리자만 댓글을 남길 수 있어요."
                  : "로그인하면 댓글을 남길 수 있어요."}
            </p>
          )}
        </>
      )}
    </section>
  );
}
