import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { resolveBoardImageUrl, saveBoardPost } from "../../api/board";
import { BOARD_TYPE } from "../../constants/board";
import { REPORT_TYPE_MAP } from "../../constants/report";
import { useModal } from "../../context/ModalContext";
import { useErrorHandler } from "../../hooks/useErrorHandler";
import Dropdown from "../common/Dropdown";
import Loading from "../common/Loading";
import { boardMarkdown, inlineImageSources, markdownImage } from "./boardMarkdown.mjs";

const BoardEditor = lazy(() => import("./BoardEditor"));
const MAX_TITLE_LENGTH = 50;
const MAX_CONTENT_LENGTH = 2000;
const MAX_IMAGES = 6;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "gif", "webp", "bmp"]);
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/gif", "image/webp", "image/bmp"]);
const reportTypes = Object.entries(REPORT_TYPE_MAP);

export default function BoardPostForm({ board, post, onCancel, onSave }) {
  const { openModal } = useModal();
  const handleError = useErrorHandler();
  const pendingImages = useRef(new Map());
  const [initialContent] = useState(() => boardMarkdown(post));
  const [title, setTitle] = useState(post?.title ?? "");
  const [content, setContent] = useState(initialContent);
  const [type, setType] = useState(post?.type || reportTypes[0][0]);
  const [pinned, setPinned] = useState(Boolean(post?.pinned));
  const [saving, setSaving] = useState(false);
  const editing = Boolean(post);
  const sources = inlineImageSources(content);
  const retainedImages = (post?.images ?? []).filter((url) => sources.has(url));
  const newImages = [...pendingImages.current].filter(([token]) => sources.has(token));
  const textLength = content.replace(markdownImage, "").trim().length;

  useEffect(() => {
    const pending = pendingImages.current;
    return () => {
      for (const { preview } of pending.values()) URL.revokeObjectURL(preview);
      pending.clear();
    };
  }, []);

  function prepareImage(file) {
    if (file.size > MAX_IMAGE_BYTES) {
      openModal("이미지는 한 장당 5MB까지 첨부할 수 있어요.");
      return null;
    }
    const extension = file.name.split(".").pop().toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(extension) || !ALLOWED_MIME_TYPES.has(file.type)) {
      openModal(`지원하지 않는 이미지 형식이에요. (${file.name})`);
      return null;
    }
    const src = `attachment:${crypto.randomUUID()}`;
    pendingImages.current.set(src, { file, preview: URL.createObjectURL(file) });
    return { src, altText: file.name.replace(/[\[\]]/g, "") };
  }

  async function save() {
    if (saving) return;
    if (!title.trim()) return openModal("제목을 입력해 주세요.");
    if (!content.trim()) return openModal("내용을 입력해 주세요.");
    if (textLength > MAX_CONTENT_LENGTH) return openModal("내용은 서식 포함 2,000자까지 입력할 수 있어요.");

    setSaving(true);
    try {
      await saveBoardPost(board, {
        postId: post?.id, title, content, type, pinned, retainedImages, pendingImages: newImages,
      });
      onSave();
    } catch (error) {
      handleError(error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="board-post">
      <div className="board-post-fields">
        {editing && <h2 id="board-heading">게시글 수정</h2>}
        {board === BOARD_TYPE.REPORT && (
          <label className="board-post-field">
            <span>분류</span>
            <Dropdown compact value={type} onChange={(event) => setType(event.target.value)}>
              {reportTypes.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </Dropdown>
          </label>
        )}
        <label className="board-post-field">
          <span>제목</span>
          <input type="text" className="mapl-input" value={title} maxLength={MAX_TITLE_LENGTH}
            placeholder="제목을 입력해 주세요." onChange={(event) => setTitle(event.target.value)} />
        </label>
        {board === BOARD_TYPE.NOTICE && (
          <label className="board-post-pin">
            <span>목록 상단 고정</span>
            <input type="checkbox" role="switch" checked={pinned} disabled={saving}
              onChange={(event) => setPinned(event.target.checked)} />
          </label>
        )}
        <div className="board-post-field">
          <span>내용</span>
          <Suspense fallback={(
            <div className="board-editor" role="status">
              <span className="sr-only">글쓰기 편집기를 준비하고 있어요.</span>
              <div className="board-editor-skeleton-toolbar" aria-hidden="true">
                {Array.from({ length: 5 }, (_, index) => <span className="board-skeleton-cell" key={index} />)}
              </div>
              <div className="board-editor-body board-editor-skeleton-body" aria-hidden="true">
                <span className="board-skeleton-cell" />
                <span className="board-skeleton-cell" />
                <span className="board-skeleton-cell" />
              </div>
            </div>
          )}>
            <BoardEditor initialMarkdown={initialContent} onChange={setContent} prepareImage={prepareImage}
              previewImage={async (src) => pendingImages.current.get(src)?.preview ?? resolveBoardImageUrl(src)}
              attachmentDisabled={saving || retainedImages.length + newImages.length >= MAX_IMAGES} />
          </Suspense>
          <small>{textLength} / {MAX_CONTENT_LENGTH}</small>
        </div>
      </div>
      <footer className="board-post-actions">
        <button type="button" className="mapl-button mapl-button-outline" onClick={onCancel}>{editing ? "취소" : "목록"}</button>
        <button type="button" className="mapl-button" onClick={save} disabled={saving}>{editing ? "저장" : "등록"}</button>
      </footer>
      {saving && <Loading label="처리 중" />}
    </div>
  );
}
