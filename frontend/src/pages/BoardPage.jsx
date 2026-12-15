import {
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { faFireFlameSimple, faImage } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { updateNoticePin } from "../api/board";
import { fetchBoardComments } from "../api/boardComments";
import BoardPost from "../components/board/BoardPost";
import AdminBadge from "../components/common/AdminBadge";
import BusyButton from "../components/common/BusyButton";
import { LoadError } from "../components/common/LoadFeedback";
import { useDelayedBusy } from "../hooks/useDelayedBusy";
import Dropdown from "../components/common/Dropdown";
import Paging from "../components/common/Paging";
import Tooltip from "../components/common/Tooltip";
import { BOARD_TYPE, POST_FORM_MODE } from "../constants/board";
import { REPORT_TYPE_MAP, STATUS_LABEL_MAP } from "../constants/report";
import { UserContext } from "../context/UserContext";
import { useModal } from "../context/ModalContext";
import { getActionError } from "../util/error";
import {
  boardSearch,
  initialBoardQuery,
  readBoardLocation,
} from "../util/boardLocation";
import {
  BOARD_PAGE_SIZE,
  countBoardPages,
  fetchBoardPage,
} from "../util/boardPagination.mjs";
import BoardTime, { useBoardClock } from "../components/board/BoardTime";
import "../styles/category-report.css";
import "./board-page.css";

const tabs = {
  [BOARD_TYPE.NOTICE]: {
    title: "공지사항",
    description: "마플의 업데이트와 서비스 소식을 확인할 수 있어요.",
  },
  [BOARD_TYPE.FREE]: {
    title: "자유게시판",
    description: "마플 사용 팁이나 일상 이야기를 나눌 수 있어요.",
  },
  [BOARD_TYPE.REPORT]: {
    title: "오류 보고",
    description: "사용 중 발견한 오류를 제보하고 처리 상태를 확인할 수 있어요.",
  },
};
const columns = {
  [BOARD_TYPE.NOTICE]: ["번호", "제목", "작성일"],
  [BOARD_TYPE.FREE]: ["번호", "제목", "작성자", "조회", "작성일"],
  [BOARD_TYPE.REPORT]: ["번호", "제목", "분류", "상태", "작성일"],
};
const API_URL = import.meta.env.VITE_API_URL;

function Filter({ label, options, value, onChange }) {
  return (
    <Dropdown
      compact
      className="board-filter"
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {Object.entries(options).map(([key, name]) => (
        <option key={key} value={key}>
          {name}
        </option>
      ))}
    </Dropdown>
  );
}

function BoardSearch({ value, onSearch }) {
  const [draft, setDraft] = useState(value);

  useLayoutEffect(() => {
    setDraft(value);
  }, [value]);

  function submitSearch() {
    onSearch(draft.trim());
  }

  return (
    <div className="board-search mapl-input">
      <input
        aria-label="제목·본문 검색"
        type="search"
        placeholder="제목·본문 검색"
        maxLength={150}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (
            event.key !== "Enter" ||
            event.nativeEvent.isComposing ||
            event.nativeEvent.keyCode === 229
          )
            return;
          event.preventDefault();
          submitSearch();
        }}
      />
      {draft && (
        <button
          type="button"
          aria-label="검색어 지우기"
          onClick={() => setDraft("")}
        >
          ×
        </button>
      )}
      <button
        type="button"
        className="board-search-submit"
        onClick={submitSearch}
      >
        검색
      </button>
    </div>
  );
}

function BoardListFrame({ board, children, loading, pending }) {
  const headings = columns[board];
  return (
    <div className="board-table" data-board={board} aria-busy={pending}>
      <div className="board-row board-columns">
        {headings.map((heading) => (
          <span key={heading}>{heading}</span>
        ))}
      </div>
      {loading ? (
        <>
          <span className="sr-only" role="status">
            게시글을 불러오는 중이에요.
          </span>
          <div className="board-skeleton" aria-hidden="true">
            {Array.from({ length: BOARD_PAGE_SIZE }, (_, index) => (
              <div className="board-row" key={index}>
                {headings.map((heading) => (
                  <span className="board-skeleton-cell" key={heading} />
                ))}
              </div>
            ))}
          </div>
        </>
      ) : (
        children
      )}
    </div>
  );
}

function NoticePin({ label }) {
  return (
    <svg
      className="board-pin"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={!label}
    >
      <path
        d="M6 3h8l-1.5 2v4l2.5 2H5l2.5-2V5zM10 11v6"
        transform="rotate(28 10 9)"
      />
    </svg>
  );
}

function PostList({ board, data, onOpen }) {
  const now = useBoardClock();
  const isFree = board === BOARD_TYPE.FREE;
  const isReport = board === BOARD_TYPE.REPORT;

  function renderPost(post, popular = false) {
    return (
      <div
        key={`${popular ? "popular" : "regular"}:${post.id}`}
        className="board-row"
        data-highlighted={popular || post.pinned ? "true" : undefined}
      >
        <span className="board-number">{post.id}</span>
        <button
          type="button"
          className="board-title"
          onClick={() => onOpen(post)}
        >
          <span className="board-title-text">
            {post.pinned && <NoticePin label="고정 공지" />}
            {popular && (
              <span
                role="img"
                aria-label="인기글"
                className="board-popular-badge"
              >
                <FontAwesomeIcon icon={faFireFlameSimple} aria-hidden="true" />
                <span aria-hidden="true">HOT</span>
              </span>
            )}
            <span className="board-title-label">{post.title}</span>
            {post.images?.length > 0 && (
              <FontAwesomeIcon
                icon={faImage}
                size="xs"
                aria-label="첨부 이미지"
                className="board-image-icon"
              />
            )}
          </span>
        </button>
        {isFree && (
          <>
            <span>
              <span className="inline-flex max-w-full items-center">
                {post.isAdmin && <AdminBadge />}
                <span className="min-w-0 truncate">{post.name}</span>
              </span>
            </span>
            <span>{post.viewCount ?? 0}</span>
          </>
        )}
        {isReport && (
          <>
            <span>{REPORT_TYPE_MAP[post.type] ?? "—"}</span>
            <span>
              <span className="board-status" data-status={post.status}>
                {STATUS_LABEL_MAP[post.status] ?? "—"}
              </span>
            </span>
          </>
        )}
        <BoardTime value={post.createdAt} now={now} />
      </div>
    );
  }

  const popular = data.popular ?? [];
  return (
    <>
      {popular.length > 0 && (
        <section aria-label="인기글">
          {popular.map((post) => renderPost(post, true))}
        </section>
      )}
      <div>{data.posts.map((post) => renderPost(post))}</div>
    </>
  );
}

export default function BoardPage() {
  const { user: accountUser } = useContext(UserContext);
  const { notify } = useModal();
  const location = useLocation();
  const {
    board: activeBoard,
    query,
    isDemo: isDemoBoard,
  } = useMemo(() => readBoardLocation(location.search), [location.search]);
  const user = isDemoBoard ? null : accountUser;
  const navigate = useNavigate();
  const detail =
    location.state?.boardDetail?.board === activeBoard
      ? location.state.boardDetail
      : null;
  const [localFormMode, setFormMode] = useState(null);
  const [pins, setPins] = useState({});
  const isNotice = activeBoard === BOARD_TYPE.NOTICE;
  const canWrite = Boolean(user && (!isNotice || user.role === "admin"));
  const canEdit = Boolean(
    detail && canWrite && (isNotice || user.id === detail.post.userId),
  );
  const formMode = detail
    ? canEdit && localFormMode === POST_FORM_MODE.EDIT
      ? localFormMode
      : POST_FORM_MODE.VIEW
    : canWrite && localFormMode === POST_FORM_MODE.CREATE
      ? localFormMode
      : null;
  const selectedPost = useMemo(() => {
    if (!detail) return null;
    if (
      detail.board === BOARD_TYPE.NOTICE &&
      Object.hasOwn(pins, detail.post.id)
    ) {
      return { ...detail.post, pinned: pins[detail.post.id] };
    }
    return detail.post;
  }, [detail, pins]);
  const cache = useRef(new Map());
  const commentRequests = useRef(new Map());
  const [openedComments, setOpenedComments] = useState(null);
  const listScroll = useRef(null);
  const returnScroll = useRef(null);
  const [, renderCache] = useState(0);
  const [finished, setFinished] = useState(null);
  const [savingPost, setSavingPost] = useState(false);
  const [reload, setReload] = useState(0);
  const [pinPending, setPinPending] = useState(false);
  const [views, setViews] = useState(null);
  const isFree = activeBoard === BOARD_TYPE.FREE;
  const isReport = activeBoard === BOARD_TYPE.REPORT;
  const request = new URLSearchParams({
    ...query,
    q: query.q.trim(),
  }).toString();
  const listUrl = `${API_URL}/api/${activeBoard}?${request}`;
  const data = cache.current.get(listUrl);
  const pending =
    !formMode && (finished?.url !== listUrl || finished.reload !== reload);
  const failed = !pending && finished?.url === listUrl && finished.error;
  const showSkeleton = useDelayedBusy(pending && !data);
  const commentUserId = user?.id;

  useEffect(() => {
    if (!detail || formMode === POST_FORM_MODE.EDIT) setOpenedComments(null);
  }, [detail, formMode]);

  useEffect(() => {
    if (isNotice || !data) return;

    const controller = new AbortController();
    const requests = new Map();
    // 인기글이 일반 목록에도 나올 수 있어 같은 글의 댓글 요청은 한 번만 보낸다.
    for (const { id } of [...(data.popular ?? []), ...data.posts]) {
      if (requests.has(id)) continue;
      requests.set(
        id,
        fetchBoardComments(
          activeBoard,
          id,
          Boolean(commentUserId),
          controller.signal,
        ).catch(() => null),
      );
    }
    commentRequests.current = requests;
    return () => {
      controller.abort();
      commentRequests.current = new Map();
    };
  }, [activeBoard, commentUserId, user?.role, data, isNotice]);

  useLayoutEffect(() => {
    const position = returnScroll.current;
    if (
      formMode === POST_FORM_MODE.VIEW &&
      position?.windowTop &&
      window.scrollY !== 0
    ) {
      window.scrollTo(0, 0);
    }
    if (!formMode && position?.url === listUrl && listScroll.current) {
      listScroll.current.scrollTop = position.top;
      if (window.scrollY !== position.windowTop)
        window.scrollTo(0, position.windowTop);
      returnScroll.current = null;
    }
  }, [formMode, listUrl]);

  function patchCachedPost(id, changes) {
    for (const [url, entry] of cache.current) {
      const parsed = new URL(url, window.location.origin);
      if (!parsed.pathname.endsWith(`/${activeBoard}`)) continue;
      const includes = (post) =>
        changes &&
        (!parsed.searchParams.get("status") ||
          parsed.searchParams.get("status") === post.status);
      const update = (posts) =>
        posts?.flatMap((post) => {
          if (post.id !== id) return [post];
          const updated = { ...post, ...changes };
          return includes(updated) ? [updated] : [];
        });
      const posts = update(entry.posts);
      const popular = update(entry.popular ?? []);
      const removed = entry.posts.length - posts.length;
      if (
        activeBoard === BOARD_TYPE.NOTICE &&
        changes &&
        Object.hasOwn(changes, "pinned")
      ) {
        posts.sort(
          (a, b) =>
            Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
            (a.pinned || parsed.searchParams.get("sort") !== "old" ? -1 : 1) *
              (Date.parse(a.createdAt) - Date.parse(b.createdAt)),
        );
      }
      cache.current.set(url, {
        ...entry,
        posts,
        popular,
        totalCount: Math.max(0, entry.totalCount - removed),
      });
    }
    renderCache((count) => count + 1);
  }

  useEffect(() => {
    if (!detail)
      setFormMode((mode) => (mode === POST_FORM_MODE.EDIT ? null : mode));
  }, [detail]);

  useEffect(() => {
    if (formMode) return;
    const controller = new AbortController();
    async function load() {
      try {
        const payload = await fetchBoardPage(listUrl, {
          signal: controller.signal,
          legacyPopular: isFree && !query.q.trim(),
        });
        if (controller.signal.aborted) return;
        const last = countBoardPages(payload);
        if (query.page > last) {
          navigate(
            {
              pathname: "/board",
              search: boardSearch(
                activeBoard,
                { ...query, page: last },
                isDemoBoard,
              ),
            },
            { replace: true },
          );
        } else {
          cache.current.delete(listUrl);
          cache.current.set(listUrl, payload);
          if (cache.current.size > 12)
            cache.current.delete(cache.current.keys().next().value);
          setFinished({ url: listUrl, reload });
          renderCache((count) => count + 1);
        }
      } catch {
        if (!controller.signal.aborted)
          setFinished({ error: true, url: listUrl, reload });
      }
    }
    void load();
    return () => controller.abort();
  }, [
    activeBoard,
    formMode,
    isDemoBoard,
    isFree,
    listUrl,
    location.search,
    navigate,
    query,
    reload,
  ]);

  function changeQuery(key, value) {
    const next = { ...query, [key]: value, page: 1 };
    showList(activeBoard, next);
  }

  function showList(board, listQuery) {
    const search = boardSearch(board, listQuery, isDemoBoard);
    navigate({ pathname: "/board", search }, { replace: true });
  }

  function changeBoard(board) {
    if (savingPost || board === activeBoard) return;
    setFormMode(null);
    showList(board, initialBoardQuery);
  }

  function openPost(post) {
    const comments = commentRequests.current.get(post.id);
    commentRequests.current.delete(post.id);
    setOpenedComments(
      comments ? { board: activeBoard, post, user, request: comments } : null,
    );
    returnScroll.current = {
      url: listUrl,
      top: listScroll.current?.scrollTop ?? 0,
      windowTop: window.scrollY,
    };
    navigate(
      { pathname: location.pathname, search: location.search },
      {
        state: {
          boardDetail: { board: activeBoard, post, openedFromList: true },
        },
      },
    );
    setViews({ post, board: activeBoard, count: post.viewCount });
    if (isReport) return;
    fetch(`${API_URL}/api/${activeBoard}/${post.id}/views`, { method: "POST" })
      .then((result) => (result.ok ? result.json() : null))
      .then((payload) => {
        if (payload)
          setViews((current) =>
            current?.post === post
              ? { ...current, count: payload.viewCount }
              : current,
          );
      })
      .catch(() => {});
  }

  async function togglePin(post) {
    if (pinPending) return;
    setPinPending(true);
    try {
      await updateNoticePin(post.id, !post.pinned);
      setPins((current) => ({ ...current, [post.id]: !post.pinned }));
      patchCachedPost(post.id, { pinned: !post.pinned });
      setReload((value) => value + 1);
    } catch (error) {
      const fallback = post.pinned
        ? "공지 고정을 해제하지 못했어요."
        : "공지를 고정하지 못했어요.";
      const message = getActionError(error, fallback);
      if (message) notify(message, "error");
    } finally {
      setPinPending(false);
    }
  }

  function closePost() {
    setFormMode(null);
    if (detail?.openedFromList) navigate(-1);
    else if (detail) showList(activeBoard, query);
    setReload((value) => value + 1);
  }

  const filtered = Boolean(query.q.trim() || query.type || query.status);
  return (
    <div className="account-page board-workspace">
      <nav className="account-surface board-sidebar" aria-label="게시판 선택">
        <h2>게시판</h2>
        {Object.entries(tabs).map(([key, { title }]) => (
          <button
            key={key}
            type="button"
            className="mapl-nav-item"
            disabled={savingPost}
            aria-current={activeBoard === key ? "page" : undefined}
            onClick={() => changeBoard(key)}
          >
            {title}
          </button>
        ))}
      </nav>
      <section
        className="account-main account-surface account-content board-surface"
        aria-labelledby="board-heading"
      >
        {(!formMode || formMode === POST_FORM_MODE.CREATE) && (
          <header className="category-report-heading board-heading">
            <div className="category-heading-copy">
              <h1 id="board-heading">{tabs[activeBoard].title}</h1>
              <p>{tabs[activeBoard].description}</p>
            </div>
            {!formMode &&
              (!user
                ? !isNotice && (
                    <div className="board-heading-action flex items-center gap-1.5">
                      <button type="button" className="mapl-button" disabled>
                        글쓰기
                      </button>
                      <Tooltip
                        triggerLabel="글쓰기 이용 안내"
                        content={
                          isDemoBoard ? (
                            <>
                              게시글을 작성하려면
                              <br />
                              실제 계정으로 로그인해 주세요.
                            </>
                          ) : (
                            <>
                              게시글을 작성하려면
                              <br />
                              로그인해 주세요.
                            </>
                          )
                        }
                      />
                    </div>
                  )
                : canWrite && (
                    <button
                      type="button"
                      className="mapl-button board-heading-action"
                      onClick={() => setFormMode(POST_FORM_MODE.CREATE)}
                    >
                      글쓰기
                    </button>
                  ))}
          </header>
        )}
        {formMode ? (
          <div
            className={
              formMode === POST_FORM_MODE.VIEW
                ? "board-main-scroll board-detail-scroll"
                : "board-compose"
            }
          >
            <BoardPost
              key={`${activeBoard}:${selectedPost?.id ?? "new"}`}
              user={user}
              isDemo={isDemoBoard}
              canEdit={canEdit}
              formMode={formMode}
              setFormMode={setFormMode}
              boardType={activeBoard}
              post={selectedPost}
              prefetchedComments={
                openedComments?.board === activeBoard &&
                openedComments.post === selectedPost &&
                openedComments.user === user
                  ? openedComments.request
                  : undefined
              }
              viewCount={
                views?.board === activeBoard &&
                views.post.id === selectedPost?.id
                  ? views.count
                  : selectedPost?.viewCount
              }
              detailAction={
                isNotice &&
                user?.role === "admin" &&
                formMode === POST_FORM_MODE.VIEW &&
                selectedPost && (
                  <BusyButton
                    busy={pinPending}
                    className="board-pin-action mapl-button mapl-button-outline"
                    data-pinned={Boolean(selectedPost.pinned)}
                    onClick={() => togglePin(selectedPost)}
                  >
                    <NoticePin />
                    {selectedPost.pinned ? "고정 해제" : "상단 고정"}
                  </BusyButton>
                )
              }
              onChangePost={patchCachedPost}
              onSavingChange={setSavingPost}
              onClose={closePost}
            />
          </div>
        ) : (
          <>
            <div className="board-controls">
              <BoardSearch
                key={activeBoard}
                value={query.q}
                onSearch={(value) => changeQuery("q", value)}
              />
              <div className="board-filters">
                {isReport && (
                  <>
                    <Filter
                      label="분류"
                      options={{ "": "전체 분류", ...REPORT_TYPE_MAP }}
                      value={query.type}
                      onChange={(value) => changeQuery("type", value)}
                    />
                    <Filter
                      label="상태"
                      options={{ "": "전체 상태", ...STATUS_LABEL_MAP }}
                      value={query.status}
                      onChange={(value) => changeQuery("status", value)}
                    />
                  </>
                )}
                <Filter
                  label="정렬"
                  options={
                    isFree
                      ? { new: "최신순", old: "오래된순", popular: "인기순" }
                      : { new: "최신순", old: "오래된순" }
                  }
                  value={query.sort}
                  onChange={(value) => changeQuery("sort", value)}
                />
              </div>
            </div>
            <div className="board-main-scroll" ref={listScroll}>
              <BoardListFrame
                board={activeBoard}
                loading={showSkeleton}
                pending={pending}
              >
                {failed && !data ? (
                  <div className="board-feedback">
                    <p role="status">게시글을 불러오지 못했어요.</p>
                    <button
                      type="button"
                      className="mapl-button mapl-button-outline"
                      onClick={() => setReload((value) => value + 1)}
                    >
                      다시 시도
                    </button>
                  </div>
                ) : data && (data.posts.length || data.popular?.length) ? (
                  <PostList board={activeBoard} data={data} onOpen={openPost} />
                ) : (
                  data && (
                    <div className="board-feedback">
                      <p role="status">
                        {filtered
                          ? "조건에 맞는 글이 없어요."
                          : "아직 등록된 글이 없어요."}
                      </p>
                      {filtered && (
                        <button
                          type="button"
                          className="mapl-button mapl-button-outline"
                          onClick={() =>
                            showList(activeBoard, initialBoardQuery)
                          }
                        >
                          검색·필터 초기화
                        </button>
                      )}
                    </div>
                  )
                )}
              </BoardListFrame>
              {failed && data && (
                <LoadError
                  message="목록을 갱신하지 못했어요."
                  onRetry={() => setReload((value) => value + 1)}
                />
              )}
            </div>
            {data && countBoardPages(data) > 1 && (
              <nav className="board-paging" aria-label="게시판 페이지 이동">
                <Paging
                  currentPage={query.page}
                  totalPages={countBoardPages(data)}
                  onPageChange={(page) =>
                    showList(activeBoard, { ...query, page })
                  }
                />
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  );
}
