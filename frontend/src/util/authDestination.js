import { matchPath } from "react-router-dom";
import { boardSearch, readBoardLocation } from "./boardLocation";

export function getAuthDestination(location) {
  if (typeof location?.pathname !== "string") return { pathname: "/" };

  if (matchPath("/board", location.pathname)) {
    const { board, query, isDemo } = readBoardLocation(
      typeof location.search === "string" ? location.search : "",
    );
    if (isDemo) return { pathname: "/" };
    const detail = location.state?.boardDetail;
    return {
      pathname: "/board",
      search: boardSearch(board, query),
      state:
        detail?.board === board && detail.post?.id != null
          ? {
              boardDetail: {
                board,
                post: detail.post,
                openedFromList: detail.openedFromList === true,
              },
            }
          : undefined,
    };
  }
  if (
    matchPath("/user/profile/edit", location.pathname) ||
    matchPath("/user/profile", location.pathname)
  ) {
    return { pathname: "/user/profile" };
  }
  if (matchPath("/user/accountbook/category", location.pathname))
    return { pathname: "/user/accountbook/category" };
  return { pathname: "/" };
}

export function authReturnState(location) {
  return { returnTo: getAuthDestination(location) };
}
