import { faEye } from "@fortawesome/free-regular-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useState } from "react";
import Markdown from "react-markdown";
import { deleteBoardPost, resolveBoardImageUrl, updateReportStatus } from "../../api/board";
import { BOARD_TYPE, POST_FORM_MODE } from "../../constants/board";
import { REPORT_TYPE_MAP, STATUS_LABEL_MAP } from "../../constants/report";
import { useModal } from "../../context/ModalContext";
import { useErrorHandler } from "../../hooks/useErrorHandler";
import Dropdown from "../common/Dropdown";
import Loading from "../common/Loading";
import BoardComments from "./BoardComments";
import BoardPostForm from "./BoardPostForm";
import BoardTime from "./BoardTime";
import { boardMarkdown } from "./boardMarkdown.mjs";

export default function BoardPost({ user, formMode, setFormMode, boardType, onClose, detailAction, viewCount, post }) {
  const { openModal, openConfirm } = useModal();
  const handleError = useErrorHandler();
  const [isLoading, setIsLoading] = useState(false);
  const [currentStatus, setCurrentStatus] = useState(post?.status);
  const [nextStatus, setNextStatus] = useState(post?.status);
  const [savingStatus, setSavingStatus] = useState(false);
  const isWriter = Boolean(user?.id && user.id === post?.userId);
  const isReport = boardType === BOARD_TYPE.REPORT;
  const isAdmin = user?.role === "admin";
  const canDelete = isAdmin || (boardType !== BOARD_TYPE.NOTICE && isWriter);

  function confirmDelete() {
    openConfirm("게시글을 삭제할까요?", "삭제한 게시글은 되돌릴 수 없어요.", async () => {
      if (!canDelete || isLoading) return;
      setIsLoading(true);
      try {
        await deleteBoardPost(boardType, post.id);
        onClose();
      } catch (error) {
        handleError(error);
      } finally {
        setIsLoading(false);
      }
    });
  }

  async function handleUpdateStatus() {
    if (savingStatus || currentStatus === nextStatus) return;
    setSavingStatus(true);
    try {
      await updateReportStatus(post.id, nextStatus);
      setCurrentStatus(nextStatus);
      openModal("변경이 완료되었습니다.");
    } catch (error) {
      handleError(error);
    } finally {
      setSavingStatus(false);
    }
  }

  if (formMode !== POST_FORM_MODE.VIEW) {
    const editing = formMode === POST_FORM_MODE.EDIT;
    return <BoardPostForm board={boardType} post={editing ? post : null} onSave={onClose}
      onCancel={editing ? () => setFormMode(POST_FORM_MODE.VIEW) : onClose} />;
  }

  return (
    <div className="board-post">
      <article className="board-post-article">
        <header className="board-post-heading">
          <div className="board-post-title-row">
            <h1 id="board-heading">{post.title}</h1>
            {detailAction || (post.pinned && <span className="board-pinned-label">고정 공지</span>)}
          </div>
          <div className="board-post-meta">
            <div className="board-post-byline">
              {post.name && <span>{post.name}</span>}
              {post.createdAt && <BoardTime value={post.createdAt} exact />}
            </div>
            {!isReport && <span className="board-post-views">
              <FontAwesomeIcon icon={faEye} aria-hidden="true" />
              <span>조회</span>
              <span>{(viewCount ?? 0).toLocaleString("ko-KR")}</span>
            </span>}
          </div>
          {isReport && <div className="board-post-classification">
            <div className="board-post-tags">
              <span className="board-status" aria-label={`분류: ${REPORT_TYPE_MAP[post.type] ?? "기타"}`}>{REPORT_TYPE_MAP[post.type] ?? "기타"}</span>
              <span className="board-status" data-status={currentStatus}>{STATUS_LABEL_MAP[currentStatus] ?? "—"}</span>
            </div>
            {isAdmin && <div className="board-post-status-control">
                <Dropdown compact aria-label="처리 상태 변경" value={nextStatus} disabled={savingStatus} onChange={(event) => setNextStatus(event.target.value)}>
                  {Object.entries(STATUS_LABEL_MAP).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </Dropdown>
                <button type="button" className="mapl-button" disabled={savingStatus || nextStatus === currentStatus} onClick={handleUpdateStatus}>저장</button>
            </div>}
          </div>}
        </header>
        <div className="board-post-body board-post-markdown">
          <Markdown skipHtml allowedElements={["p", "strong", "em", "ul", "ol", "li", "br", "img"]} unwrapDisallowed
            components={{ img: ({ src, alt }) => post.images?.includes(src)
              ? <img className="board-inline-image" src={resolveBoardImageUrl(src)} alt={alt ?? ""} loading="lazy" />
              : null }}>
            {boardMarkdown(post)}
          </Markdown>
        </div>
      </article>
      {(isReport || boardType === BOARD_TYPE.FREE) &&
        <BoardComments key={`${user?.id ?? "guest"}:${user?.role ?? ""}`} board={boardType} post={post} user={user} />}
      <footer className="board-post-actions">
        <button type="button" className="mapl-button mapl-button-outline" onClick={onClose}>목록</button>
        {isWriter && <button type="button" className="mapl-button" onClick={() => setFormMode(POST_FORM_MODE.EDIT)}>편집</button>}
        {canDelete && <button type="button" className="mapl-button mapl-button-outline board-post-delete" onClick={confirmDelete}>삭제</button>}
      </footer>
      {isLoading && <Loading label="처리 중" />}
    </div>
  );
}
