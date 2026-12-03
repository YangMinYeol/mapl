import { useContext, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { faImage } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { updateNoticePin } from "../api/board";
import BoardPost from "../components/board/BoardPost";
import Dropdown from "../components/common/Dropdown";
import Paging from "../components/common/Paging";
import Tooltip from "../components/common/Tooltip";
import { BOARD_TYPE, POST_FORM_MODE } from "../constants/board";
import { REPORT_TYPE_MAP, STATUS_LABEL_MAP } from "../constants/report";
import { UserContext } from "../context/UserContext";
import { useErrorHandler } from "../hooks/useErrorHandler";
import { boardSearch, initialBoardQuery, readBoardLocation } from "../util/boardLocation";
import BoardTime, { useBoardClock } from "../components/board/BoardTime";
import "../styles/category-report.css";
import "./board-page.css";

const tabs = {
  [BOARD_TYPE.NOTICE]: { title: "공지사항", description: "마플의 업데이트와 서비스 소식을 확인할 수 있어요." },
  [BOARD_TYPE.FREE]: { title: "자유게시판", description: "마플 사용 팁이나 일상 이야기를 나눌 수 있어요." },
  [BOARD_TYPE.REPORT]: { title: "오류 보고", description: "사용 중 발견한 오류를 제보하고 처리 상태를 확인할 수 있어요." },
};
const columns = {
  [BOARD_TYPE.NOTICE]: ["번호", "제목", "작성일"],
  [BOARD_TYPE.FREE]: ["번호", "제목", "작성자", "조회", "작성일"],
  [BOARD_TYPE.REPORT]: ["번호", "제목", "분류", "상태", "작성일"],
};
const API_URL = import.meta.env.VITE_API_URL;
const PAGE_SIZE = 10;

function Filter({ label, options, value, onChange }) {
  return (
    <Dropdown compact className="board-filter" aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      {Object.entries(options).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
    </Dropdown>
  );
}

function BoardListFrame({ board, children, loading }) {
  const headings = columns[board];
  return (
    <div className="board-table" data-board={board}>
      <div className="board-row board-columns">
        {headings.map((heading) => <span key={heading}>{heading}</span>)}
      </div>
      {loading ? (
        <>
          <span className="sr-only" role="status">게시글을 불러오는 중이에요.</span>
          <div className="board-skeleton" aria-hidden="true">
            {Array.from({ length: PAGE_SIZE }, (_, index) => (
              <div className="board-row" key={index}>
                {headings.map((heading) => <span className="board-skeleton-cell" key={heading} />)}
              </div>
            ))}
          </div>
        </>
      ) : children}
    </div>
  );
}

function NoticePin({ label }) {
  return (
    <svg className="board-pin" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5"
      strokeLinecap="round" strokeLinejoin="round" role={label ? "img" : undefined}
      aria-label={label} aria-hidden={!label}>
      <path d="M6 3h8l-1.5 2v4l2.5 2H5l2.5-2V5zM10 11v6" transform="rotate(28 10 9)" />
    </svg>
  );
}

function PostList({ board, data, onOpen }) {
  const now = useBoardClock();
  const isFree = board === BOARD_TYPE.FREE;
  const isReport = board === BOARD_TYPE.REPORT;

  function renderPost(post, popular = false) {
    return (
      <div key={post.id} className="board-row" data-highlighted={popular || post.pinned ? "true" : undefined}>
        <span className="board-number">{post.id}</span>
        <button type="button" className="board-title" onClick={() => onOpen(post)}>
          <span className="board-title-text">
            {post.pinned && <NoticePin label="고정 공지" />}
            <span className="board-title-label">{post.title}</span>
            {post.images?.length > 0 && <FontAwesomeIcon icon={faImage} size="xs" aria-label="첨부 이미지" className="board-image-icon" />}
          </span>
        </button>
        {isFree && <><span>{post.name}</span><span>{post.viewCount ?? 0}</span></>}
        {isReport && <>
          <span>{REPORT_TYPE_MAP[post.type] ?? "—"}</span>
          <span><span className="board-status" data-status={post.status}>{STATUS_LABEL_MAP[post.status] ?? "—"}</span></span>
        </>}
        <BoardTime value={post.createdAt} now={now} />
      </div>
    );
  }

  const popular = data.popular ?? [];
  return (
    <>
      {popular.map((post) => renderPost(post, true))}
      {data.posts.map((post) => renderPost(post))}
    </>
  );
}

export default function BoardPage() {
  const { user: accountUser } = useContext(UserContext);
  const handleError = useErrorHandler();
  const location = useLocation();
  const { board: activeBoard, query, isDemo: isDemoBoard } = readBoardLocation(location.search);
  const user = isDemoBoard ? null : accountUser;
  const navigate = useNavigate();
  const detail = location.state?.boardDetail?.board === activeBoard ? location.state.boardDetail : null;
  const [localFormMode, setFormMode] = useState(null);
  const [pins, setPins] = useState({});
  const formMode = detail ? (localFormMode === POST_FORM_MODE.EDIT ? localFormMode : POST_FORM_MODE.VIEW)
    : (localFormMode === POST_FORM_MODE.CREATE ? localFormMode : null);
  const selectedPost = useMemo(() => {
    if (!detail) return null;
    if (detail.board === BOARD_TYPE.NOTICE && Object.hasOwn(pins, detail.post.id)) {
      return { ...detail.post, pinned: pins[detail.post.id] };
    }
    return detail.post;
  }, [detail, pins]);
  const [response, setResponse] = useState(null);
  const [reload, setReload] = useState(0);
  const [pinPending, setPinPending] = useState(false);
  const [views, setViews] = useState(null);
  const isNotice = activeBoard === BOARD_TYPE.NOTICE;
  const isFree = activeBoard === BOARD_TYPE.FREE;
  const isReport = activeBoard === BOARD_TYPE.REPORT;
  const canWrite = Boolean(user && (!isNotice || user.role === "admin"));
  const request = new URLSearchParams({ ...query, q: query.q.trim() }).toString();
  const listUrl = `${API_URL}/api/${activeBoard}?${request}`;
  const data = response?.url === listUrl && response.reload === reload ? response : null;

  useEffect(() => {
    if (!detail) setFormMode((mode) => mode === POST_FORM_MODE.EDIT ? null : mode);
  }, [detail]);

  useEffect(() => {
    if (formMode) return;
    const controller = new AbortController();
    async function load() {
      try {
        const result = await fetch(listUrl, { signal: controller.signal });
        if (!result.ok) throw new Error("목록을 불러오지 못했어요.");
        const payload = await result.json();
        if (controller.signal.aborted) return;
        const last = Math.max(1, Math.ceil(payload.totalCount / PAGE_SIZE));
        if (query.page > last) {
          navigate({ pathname: "/board", search: boardSearch(activeBoard, { ...query, page: last }, isDemoBoard) }, { replace: true });
        } else {
          setResponse({ ...payload, url: listUrl, reload });
        }
      } catch {
        if (!controller.signal.aborted) setResponse({ error: true, url: listUrl, reload });
      }
    }
    const timer = setTimeout(load, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [listUrl, formMode, query.page, reload]);

  function changeQuery(key, value) {
    showList(activeBoard, { ...query, [key]: value, page: 1 });
  }

  function showList(board, listQuery) {
    navigate({ pathname: "/board", search: boardSearch(board, listQuery, isDemoBoard) }, { replace: true });
  }

  function changeBoard(board) {
    if (board === activeBoard) return;
    setFormMode(null);
    showList(board, initialBoardQuery);
  }

  function openPost(post) {
    navigate({ pathname: location.pathname, search: location.search }, {
      state: { boardDetail: { board: activeBoard, post, openedFromList: true } },
    });
    setViews({ post, board: activeBoard, count: post.viewCount });
    if (isReport) return;
    fetch(`${API_URL}/api/${activeBoard}/${post.id}/views`, { method: "POST" })
      .then((result) => result.ok ? result.json() : null)
      .then((payload) => {
        if (payload) setViews((current) => current?.post === post ? { ...current, count: payload.viewCount } : current);
      })
      .catch(() => {});
  }

  async function togglePin(post) {
    if (pinPending) return;
    setPinPending(true);
    try {
      await updateNoticePin(post.id, !post.pinned);
      setPins((current) => ({ ...current, [post.id]: !post.pinned }));
      setReload((value) => value + 1);
    } catch (error) {
      handleError(error);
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
          <button key={key} type="button" aria-current={activeBoard === key ? "page" : undefined} onClick={() => changeBoard(key)}>{title}</button>
        ))}
      </nav>
      <section className="account-main account-surface account-content board-surface" aria-labelledby="board-heading">
        {(!formMode || formMode === POST_FORM_MODE.CREATE) && <header className="category-report-heading board-heading">
          <div className="category-heading-copy">
            <h1 id="board-heading">{tabs[activeBoard].title}</h1>
            <p>{tabs[activeBoard].description}</p>
          </div>
          {!formMode && (isDemoBoard ? !isNotice && (
            <Tooltip className="board-heading-action" focusable content="게시글을 작성하려면 로그인해 주세요.">
              <button type="button" className="mapl-button pointer-events-none" disabled>글쓰기</button>
            </Tooltip>
          ) : canWrite && (
            <button type="button" className="mapl-button board-heading-action" onClick={() => setFormMode(POST_FORM_MODE.CREATE)}>글쓰기</button>
          ))}
        </header>}
        {formMode ? (
          <div className={formMode === POST_FORM_MODE.VIEW ? "board-main-scroll board-detail-scroll" : "board-main-scroll"}>
            <BoardPost key={`${activeBoard}:${selectedPost?.id ?? "new"}`} user={user}
              formMode={formMode} setFormMode={setFormMode} boardType={activeBoard} post={selectedPost}
              viewCount={views?.board === activeBoard && views.post.id === selectedPost?.id ? views.count : selectedPost?.viewCount}
              detailAction={isNotice && user?.role === "admin" && formMode === POST_FORM_MODE.VIEW && selectedPost && (
                <button type="button" className="board-pin-action mapl-button mapl-button-outline" data-pinned={Boolean(selectedPost.pinned)} onClick={() => togglePin(selectedPost)} disabled={pinPending}>
                  <NoticePin />{selectedPost.pinned ? "고정 해제" : "상단 고정"}
                </button>
              )}
              onClose={closePost} />
          </div>
        ) : (
          <>
            <div className="board-controls">
              <div className="board-search mapl-input">
                <input aria-label="제목·본문 검색" type="search" placeholder="제목·본문 검색" maxLength={150}
                  value={query.q} onChange={(event) => changeQuery("q", event.target.value)} />
                {query.q && <button type="button" aria-label="검색어 지우기" onClick={() => changeQuery("q", "")}>×</button>}
              </div>
              {isReport && <div className="board-report-filters">
                <Filter label="분류" options={{ "": "전체 분류", ...REPORT_TYPE_MAP }} value={query.type} onChange={(value) => changeQuery("type", value)} />
                <Filter label="상태" options={{ "": "전체 상태", ...STATUS_LABEL_MAP }} value={query.status} onChange={(value) => changeQuery("status", value)} />
              </div>}
              <div className="board-sort">
                <Filter label="정렬" options={isFree ? { new: "최신순", old: "오래된순", popular: "인기순" } : { new: "최신순", old: "오래된순" }}
                  value={query.sort} onChange={(value) => changeQuery("sort", value)} />
              </div>
            </div>
            <div className="board-main-scroll">
              <BoardListFrame board={activeBoard} loading={!data}>
                {data?.error ? (
                  <div className="board-feedback">
                    <p role="status">게시글을 불러오지 못했어요.</p>
                    <button type="button" className="mapl-button mapl-button-outline" onClick={() => setReload((value) => value + 1)}>다시 시도</button>
                  </div>
                ) : data && (data.posts.length || data.popular?.length) ? (
                  <PostList board={activeBoard} data={data} onOpen={openPost} />
                ) : data && (
                  <div className="board-feedback">
                    <p role="status">{filtered ? "조건에 맞는 글이 없어요." : "아직 등록된 글이 없어요."}</p>
                    {filtered && <button type="button" className="mapl-button mapl-button-outline" onClick={() => showList(activeBoard, initialBoardQuery)}>검색·필터 초기화</button>}
                  </div>
                )}
              </BoardListFrame>
            </div>
            {data?.totalCount > PAGE_SIZE && <nav className="board-paging" aria-label="게시판 페이지 이동"><Paging currentPage={query.page} totalPages={Math.ceil(data.totalCount / PAGE_SIZE)} onPageChange={(page) => showList(activeBoard, { ...query, page })} /></nav>}
          </>
        )}
      </section>
    </div>
  );
}
