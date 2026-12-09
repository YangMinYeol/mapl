import { faEye } from "@fortawesome/free-regular-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useState } from "react";
import Markdown from "react-markdown";
import {
  deleteBoardPost,
  resolveBoardImageUrl,
  updateReportStatus,
} from "../../api/board";
import { BOARD_TYPE, POST_FORM_MODE } from "../../constants/board";
import { REPORT_TYPE_MAP, STATUS_LABEL_MAP } from "../../constants/report";
import { useModal } from "../../context/ModalContext";
import { getActionError } from "../../util/error";
import Dropdown from "../common/Dropdown";
import BusyButton from "../common/BusyButton";
import AdminBadge from "../common/AdminBadge";
import BoardComments from "./BoardComments";
import BoardPostForm from "./BoardPostForm";
import BoardTime from "./BoardTime";
import { boardMarkdown } from "./boardMarkdown.mjs";

function BoardImage({ src, alt }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span role="status">이미지를 불러오지 못했어요.</span>;
  return (
    <img
      className="board-inline-image"
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export default function BoardPost({
  user,
  canEdit,
  formMode,
  setFormMode,
  boardType,
  onClose,
  detailAction,
  viewCount,
  post,
  onChangePost,
  onSavingChange,
  prefetchedComments,
  isDemo,
}) {
  const { openConfirm, notify } = useModal();
  const [currentStatus, setCurrentStatus] = useState(post?.status);
  const [nextStatus, setNextStatus] = useState(post?.status);
  const [savingStatus, setSavingStatus] = useState(false);
  const isReport = boardType === BOARD_TYPE.REPORT;
  const isAdmin = user?.role === "admin";
  const canDelete = isAdmin || canEdit;

  function confirmDelete() {
    openConfirm(
      "게시글을 삭제할까요?",
      "삭제한 게시글은 되돌릴 수 없어요.",
      async () => {
        if (!canDelete) return;
        await deleteBoardPost(boardType, post.id);
        onChangePost(post.id, null);
        onClose();
      },
      undefined,
      {
        yes: "삭제",
        pending: true,
        danger: true,
        onError: (error) => {
          const message = getActionError(
            error,
            "게시글을 삭제하지 못했어요. 다시 시도해 주세요.",
          );
          if (message) notify(message, "error");
        },
      },
    );
  }

  async function handleUpdateStatus() {
    if (savingStatus || currentStatus === nextStatus) return;
    setSavingStatus(true);
    try {
      await updateReportStatus(post.id, nextStatus);
      setCurrentStatus(nextStatus);
      onChangePost(post.id, { status: nextStatus });
      notify("상태를 변경했어요.", "success");
    } catch (error) {
      const message = getActionError(
        error,
        "오류 보고 상태를 변경하지 못했어요.",
      );
      if (message) notify(message, "error");
    } finally {
      setSavingStatus(false);
    }
  }

  if (formMode !== POST_FORM_MODE.VIEW) {
    const editing = formMode === POST_FORM_MODE.EDIT;
    return (
      <BoardPostForm
        board={boardType}
        post={editing ? post : null}
        onSave={onClose}
        onSavingChange={onSavingChange}
        onCancel={editing ? () => setFormMode(POST_FORM_MODE.VIEW) : onClose}
      />
    );
  }

  return (
    <div className="board-post">
      <article className="board-post-article">
        <header className="board-post-heading">
          <div className="board-post-title-row">
            <h1 id="board-heading">{post.title}</h1>
            {detailAction ||
              (post.pinned && (
                <span className="board-pinned-label">고정 공지</span>
              ))}
          </div>
          <div className="board-post-meta">
            <div className="board-post-byline">
              {post.name && (
                <span className="inline-flex items-center">
                  {post.isAdmin && <AdminBadge />}
                  <span>{post.name}</span>
                </span>
              )}
              {post.createdAt && <BoardTime value={post.createdAt} exact />}
            </div>
            {!isReport && (
              <span className="board-post-views">
                <FontAwesomeIcon icon={faEye} aria-hidden="true" />
                <span>조회</span>
                <span>{(viewCount ?? 0).toLocaleString("ko-KR")}</span>
              </span>
            )}
          </div>
          {isReport && (
            <div className="board-post-classification">
              <div className="board-post-tags">
                <span
                  className="board-status"
                  aria-label={`분류: ${REPORT_TYPE_MAP[post.type] ?? "기타"}`}
                >
                  {REPORT_TYPE_MAP[post.type] ?? "기타"}
                </span>
                <span className="board-status" data-status={currentStatus}>
                  {STATUS_LABEL_MAP[currentStatus] ?? "—"}
                </span>
              </div>
              {isAdmin && (
                <div className="board-post-status-control">
                  <Dropdown
                    compact
                    aria-label="처리 상태 변경"
                    value={nextStatus}
                    disabled={savingStatus}
                    onChange={(event) => setNextStatus(event.target.value)}
                  >
                    {Object.entries(STATUS_LABEL_MAP).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </Dropdown>
                  <BusyButton
                    className="mapl-button"
                    busy={savingStatus}
                    disabled={nextStatus === currentStatus}
                    onClick={handleUpdateStatus}
                  >
                    저장
                  </BusyButton>
                </div>
              )}
            </div>
          )}
        </header>
        <div className="board-post-body board-post-markdown">
          <Markdown
            skipHtml
            allowedElements={[
              "p",
              "strong",
              "em",
              "ul",
              "ol",
              "li",
              "br",
              "img",
            ]}
            unwrapDisallowed
            components={{
              img: ({ src, alt }) =>
                post.images?.includes(src) ? (
                  <BoardImage
                    key={src}
                    src={resolveBoardImageUrl(src)}
                    alt={alt ?? ""}
                  />
                ) : null,
            }}
          >
            {boardMarkdown(post)}
          </Markdown>
        </div>
      </article>
      {(isReport || boardType === BOARD_TYPE.FREE) && (
        <BoardComments
          key={`${user?.id ?? "guest"}:${user?.role ?? ""}`}
          board={boardType}
          post={post}
          user={user}
          prefetchedComments={prefetchedComments}
          isDemo={isDemo}
        />
      )}
      <footer className="board-post-actions">
        <button
          type="button"
          className="mapl-button mapl-button-outline"
          onClick={onClose}
        >
          목록
        </button>
        {canEdit && (
          <button
            type="button"
            className="mapl-button"
            onClick={() => setFormMode(POST_FORM_MODE.EDIT)}
          >
            편집
          </button>
        )}
        {canDelete && (
          <button
            type="button"
            className="mapl-button mapl-button-danger"
            onClick={confirmDelete}
          >
            삭제
          </button>
        )}
      </footer>
    </div>
  );
}
