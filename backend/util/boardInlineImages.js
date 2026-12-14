class BoardImageError extends Error {}

function resolveBoardImages(content, ids, files) {
  const imagePattern = /!\[(?:\\.|[^\]\\])*\]\((?:<[^>]+>|[^\s)]+)\)/g;
  const body = typeof content === "string" ? content : "";
  if (body.replace(imagePattern, "").trim().length > 2000) {
    throw new BoardImageError("내용은 서식 포함 2,000자까지 입력할 수 있어요.");
  }
  if (Array.from(body.matchAll(imagePattern)).length > 6) {
    throw new BoardImageError("이미지는 최대 6장까지 첨부할 수 있어요.");
  }
  const tokens = ids === undefined ? [] : Array.isArray(ids) ? ids : [ids];
  const pattern = /(!\[(?:\\.|[^\]\\])*\])\(<?(attachment:[a-f0-9-]{36})>?\)/g;
  const used = new Set(Array.from(body.matchAll(pattern), (match) => match[2]));
  if (
    tokens.length !== files.length ||
    new Set(tokens).size !== tokens.length ||
    used.size !== tokens.length ||
    tokens.some((token) => !used.has(token))
  ) {
    throw new BoardImageError("본문 이미지와 첨부 파일이 일치하지 않아요.");
  }
  if (!tokens.length) return content;
  const paths = new Map(
    tokens.map((token, index) => [token, files[index].path]),
  );
  return content.replace(pattern, (_, alt, token) => {
    const url = paths
      .get(token)
      .replace(
        /[()<>\s]/g,
        (character) =>
          "%" +
          character.charCodeAt(0).toString(16).padStart(2, "0").toUpperCase(),
      );
    return `${alt}(<${url}>)`;
  });
}

module.exports = resolveBoardImages;
module.exports.BoardImageError = BoardImageError;
