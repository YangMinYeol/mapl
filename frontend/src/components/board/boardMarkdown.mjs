export function boardMarkdown(post) {
  const content = post?.content ?? "";
  const isMarkdown = post?.contentFormat === "markdown";
  const body = isMarkdown
    ? content
    : content
        .replace(/[\\`*_{}[\]()<>#+\-.!|>~]/g, "\\$&")
        .replace(/\r?\n/g, "  \n");
  const embedded = isMarkdown ? inlineImageSources(body) : new Set();
  const attachments = [...new Set(post?.images ?? [])].filter(
    (url) => !embedded.has(url),
  );
  return [body, ...attachments.map((url) => `![첨부 이미지](<${url}>)`)]
    .filter(Boolean)
    .join("\n\n");
}

export const markdownImage =
  /!\[(?:\\.|[^\]\\])*\]\((?:<([^>]+)>|([^\s)]+))\)/g;

export function inlineImageSources(markdown) {
  return new Set(
    Array.from(
      markdown.matchAll(markdownImage),
      (match) => match[1] ?? match[2],
    ),
  );
}
