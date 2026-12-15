const express = require("express");

const router = express.Router();
const endpoint =
  "https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService/getHoliDeInfo";

router.get("/", async (req, res) => {
  const { year, month } = req.query;
  if (
    typeof year !== "string" ||
    !/^\d{4}$/.test(year) ||
    typeof month !== "string" ||
    !/^(0?[1-9]|1[0-2])$/.test(month)
  ) {
    return res.status(400).json({ message: "연도와 월을 확인해 주세요." });
  }

  const key = process.env.HOLIDAY_API_KEY;
  if (!key) return res.sendStatus(503);

  const url = new URL(endpoint);
  url.search = new URLSearchParams({
    serviceKey: key,
    solYear: year,
    solMonth: month.padStart(2, "0"),
    _type: "json",
  }).toString();

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return res.sendStatus(502);
    const { response: result } = await response.json();
    if (result?.header?.resultCode !== "00" || !result.body)
      return res.sendStatus(502);

    const items = result.body.items?.item;
    res.set("Cache-Control", "public, max-age=3600");
    return res.json(Array.isArray(items) ? items : items ? [items] : []);
  } catch {
    // 외부 요청 URL에는 인증 키가 들어 있어 오류 원문을 남기지 않는다.
    return res.sendStatus(502);
  }
});

module.exports = router;
