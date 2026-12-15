const express = require("express");
const { createHash, createHmac, randomBytes } = require("node:crypto");
const bcrypt = require("bcrypt");
const nodemailer = require("nodemailer");
const db = require("../db");
const { clearRefreshCookie } = require("../util/refreshCookie");
const {
  EMAIL_PATTERN,
  PASSWORD_PATTERN,
  PASSWORD_MESSAGE,
} = require("../util/accountValidation");
const {
  resetEmailSubject,
  renderResetEmail,
} = require("./accountRecoveryEmail");

const router = express.Router();
const TOKEN = /^[a-zA-Z0-9_-]{43}$/;
const invalidLink = "링크가 만료되었거나 이미 사용됐어요.";
const resetLinkMinutes = 5;
const dailyMailLimit = 100;
const dailyMailBucket = "brevo:password-reset:daily";
const isHosted = () =>
  process.env.NODE_ENV === "production" || process.env.RENDER === "true";

router.use((_req, res, next) => {
  res.set({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
  if (isHosted() && process.env.ACCOUNT_RECOVERY_ENABLED !== "true") {
    return res
      .status(503)
      .json({ message: "계정 찾기를 지금 이용할 수 없어요." });
  }
  next();
});

function getMailSettings() {
  const {
    GMAIL_USER,
    GMAIL_APP_PASSWORD,
    BREVO_API_KEY,
    ACCOUNT_RECOVERY_FROM,
    ACCOUNT_RECOVERY_ORIGIN,
  } = process.env;
  const hosted = isHosted();
  const origin = URL.parse(ACCOUNT_RECOVERY_ORIGIN ?? "");
  if (
    !origin ||
    (origin.protocol !== "https:" &&
      (hosted || origin.origin !== "http://localhost:5173"))
  )
    return null;
  // Render 무료 서비스의 SMTP 연결 제한 때문에 운영에서는 Brevo API를 사용한다.
  if (BREVO_API_KEY && ACCOUNT_RECOVERY_FROM)
    return { apiKey: BREVO_API_KEY, from: ACCOUNT_RECOVERY_FROM, origin };
  const password = GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  if (!hosted && GMAIL_USER && password)
    return {
      gmail: { user: GMAIL_USER, pass: password },
      from: GMAIL_USER,
      origin,
    };
  return null;
}

const digestToken = (token) => createHash("sha256").update(token).digest("hex");

async function allowRequest(secret, bucket, limit) {
  const key = createHmac("sha256", secret).update(bucket).digest("hex");
  const {
    rows: [record],
  } = await db.query(
    `INSERT INTO account_recovery_limit (bucket, attempts, expires_at)
       VALUES ($1, 1, now() + interval '15 minutes')
     ON CONFLICT (bucket) DO UPDATE SET
       attempts = CASE WHEN account_recovery_limit.expires_at <= now() THEN 1 ELSE account_recovery_limit.attempts + 1 END,
       expires_at = CASE WHEN account_recovery_limit.expires_at <= now() THEN EXCLUDED.expires_at ELSE account_recovery_limit.expires_at END
     WHERE account_recovery_limit.expires_at <= now() OR account_recovery_limit.attempts < $2
     RETURNING attempts`,
    [key, limit],
  );
  return Boolean(record);
}

async function sendEmail(settings, to, title, body) {
  if (settings.gmail) {
    const transport = nodemailer.createTransport({
      service: "gmail",
      auth: settings.gmail,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 8000,
    });
    await transport.sendMail({
      from: { name: "마플", address: settings.from },
      to,
      subject: title,
      html: body,
    });
    return;
  }
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": settings.apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      sender: { name: "마플", email: settings.from },
      to: [{ email: to }],
      subject: title,
      htmlContent: body,
    }),
    signal: AbortSignal.timeout(8000),
  });
  const data = await response.json().catch(() => null);
  if (response.status !== 201 || !data?.messageId) {
    throw Object.assign(new Error("Brevo rejected the request"), {
      code: `BREVO_HTTP_${response.status}`,
    });
  }
}

// 예전 데이터에서 이메일이 겹치더라도 하나의 일반 계정을 특정할 수 있을 때만 복구한다.
async function findRecoveryAccount(mode, email, userId) {
  const { rows } = await db.query(
    `SELECT u.id, u.user_id, u.email FROM users u
     WHERE lower(btrim(u.email)) = $1 AND ($2::text IS NULL OR u.user_id = $2)
       AND COALESCE(to_jsonb(u)->>'role', 'user') NOT IN ('demo', 'author')
       AND NOT EXISTS (SELECT 1 FROM social_identity s WHERE s.user_id = u.id)
     LIMIT 2`,
    [email, mode === "password" ? userId : null],
  );
  return rows.length === 1 ? rows[0] : null;
}

// 발송 직전에 DB에서 한 통을 예약한다. 응답이 유실된 발송도 한도에 포함한다.
async function reserveDailyMail(client) {
  const { rowCount } = await client.query(
    `INSERT INTO account_recovery_limit (bucket, attempts, expires_at)
       VALUES ($1, 1, (date_trunc('day', now() AT TIME ZONE 'Asia/Seoul') + interval '1 day') AT TIME ZONE 'Asia/Seoul')
     ON CONFLICT (bucket) DO UPDATE SET
       attempts = CASE WHEN account_recovery_limit.expires_at <= now() THEN 1 ELSE account_recovery_limit.attempts + 1 END,
       expires_at = EXCLUDED.expires_at
     WHERE account_recovery_limit.expires_at <= now() OR account_recovery_limit.attempts < $2
     RETURNING attempts`,
    [dailyMailBucket, dailyMailLimit],
  );
  if (rowCount) return null;
  const { rows } = await client.query(
    "SELECT expires_at FROM account_recovery_limit WHERE bucket = $1",
    [dailyMailBucket],
  );
  return new Date(rows[0].expires_at).toISOString();
}

async function sendResetEmail(settings, user, email) {
  const token = randomBytes(32).toString("base64url");
  const digest = digestToken(token);
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    // 계정 정보를 먼저 잠그고, 발송 한도에 걸리면 기존 링크를 보존한다.
    const { rowCount } = await client.query(
      `INSERT INTO account_recovery_token (user_id, digest, email, expires_at)
       SELECT id, $2, $3, now() + $4::integer * interval '1 minute'
       FROM users WHERE id = $1 AND lower(btrim(email)) = $3 FOR UPDATE
     ON CONFLICT (user_id) DO UPDATE SET
       digest = EXCLUDED.digest, email = EXCLUDED.email, expires_at = EXCLUDED.expires_at
     WHERE account_recovery_token.expires_at <= EXCLUDED.expires_at - interval '1 minute'
     RETURNING digest`,
      [user.id, digest, email, resetLinkMinutes],
    );
    const retryAt =
      rowCount && settings.apiKey ? await reserveDailyMail(client) : null;
    if (!rowCount || retryAt) {
      await client.query("ROLLBACK");
      return { sent: false, retryAt };
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
  const link = new URL("/account-recovery/reset", settings.origin);
  link.hash = new URLSearchParams({ token });
  try {
    await sendEmail(
      settings,
      user.email,
      resetEmailSubject,
      renderResetEmail(link, resetLinkMinutes),
    );
    return { sent: true };
  } catch (error) {
    await db.query("DELETE FROM account_recovery_token WHERE digest = $1", [
      digest,
    ]);
    throw error;
  }
}

router.post("/request", async (req, res, next) => {
  const { mode, email, userId } = req.body ?? {};
  const normalizedEmail =
    typeof email === "string" ? email.trim().toLowerCase() : "";
  const enteredId = typeof userId === "string" ? userId.trim() : "";
  if (
    !["id", "password"].includes(mode) ||
    normalizedEmail.length > 100 ||
    !EMAIL_PATTERN.test(normalizedEmail) ||
    (mode === "password" && (!enteredId || enteredId.length > 20))
  ) {
    return res
      .status(400)
      .json({ message: "입력한 아이디와 이메일을 확인해 주세요." });
  }
  try {
    const secret = process.env.REFRESH_TOKEN_SECRET;
    const mail = mode === "password" ? getMailSettings() : null;
    if (!secret || (mode === "password" && !mail)) {
      return res
        .status(503)
        .json({ message: "계정 찾기를 지금 이용할 수 없어요." });
    }
    if (
      !(await allowRequest(secret, `request-ip:${req.ip}`, 60)) ||
      !(await allowRequest(secret, `request-email:${normalizedEmail}`, 5))
    ) {
      return res
        .status(429)
        .json({ message: "요청이 너무 많아요. 잠시 후 다시 시도해 주세요." });
    }
    const user = await findRecoveryAccount(mode, normalizedEmail, enteredId);
    if (!user) {
      return res
        .status(404)
        .json({ message: "입력하신 정보와 일치하는 일반 계정이 없어요." });
    }
    if (mode === "id") return res.json({ userId: user.user_id });
    const { sent, retryAt } = await sendResetEmail(mail, user, normalizedEmail);
    if (retryAt) {
      return res.status(429).json({
        code: "DAILY_MAIL_LIMIT",
        message:
          "오늘 보낼 수 있는 비밀번호 재설정 메일을 모두 보냈어요. 한국시간 자정 이후 다시 시도해 주세요.",
        retryAt,
      });
    }
    if (!sent) {
      return res.status(429).json({
        message: "최근에 재설정 메일을 요청했어요. 잠시 뒤 다시 시도해 주세요.",
      });
    }
    return res.json({
      message: "이메일을 보냈어요. 받은메일함을 확인해 주세요.",
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/reset", async (req, res, next) => {
  const { token, password } = req.body ?? {};
  if (typeof token !== "string" || !TOKEN.test(token))
    return res.status(400).json({ message: invalidLink });
  if (typeof password !== "string" || !PASSWORD_PATTERN.test(password)) {
    return res.status(400).json({
      message: PASSWORD_MESSAGE,
    });
  }
  try {
    const secret = process.env.REFRESH_TOKEN_SECRET;
    if (!secret)
      return res
        .status(503)
        .json({ message: "비밀번호 찾기를 지금 이용할 수 없어요." });
    if (!(await allowRequest(secret, `reset-ip:${req.ip}`, 60))) {
      return res
        .status(429)
        .json({ message: "요청이 너무 많아요. 잠시 후 다시 시도해 주세요." });
    }
    const digest = digestToken(token);
    const valid = await db.query(
      "SELECT 1 FROM account_recovery_token WHERE digest = $1 AND expires_at > now()",
      [digest],
    );
    if (!valid.rows.length)
      return res.status(400).json({ message: invalidLink });
    const passwordHash = await bcrypt.hash(password, 10);
    // 해시를 만드는 동안 같은 링크가 쓰일 수 있어 토큰을 삭제한 요청만 비밀번호와 세션 버전을 바꾼다.
    const { rows } = await db.query(
      `WITH owner AS (
         SELECT u.id FROM users u JOIN account_recovery_token t ON t.user_id = u.id
         WHERE t.digest = $1 AND t.expires_at > now() FOR UPDATE OF u
       ), consumed AS (
         DELETE FROM account_recovery_token t USING owner
         WHERE t.user_id = owner.id AND t.digest = $1 AND t.expires_at > now() RETURNING t.user_id, t.email
       )
       UPDATE users u SET password = $2, session_version = session_version + 1, updated_at = now()
       FROM consumed WHERE u.id = consumed.user_id AND lower(btrim(u.email)) = consumed.email
         AND COALESCE(to_jsonb(u)->>'role', 'user') NOT IN ('demo', 'author')
         AND NOT EXISTS (SELECT 1 FROM social_identity s WHERE s.user_id = u.id)
       RETURNING u.id`,
      [digest, passwordHash],
    );
    if (!rows.length) return res.status(400).json({ message: invalidLink });
    clearRefreshCookie(res);
    return res.json({
      message: "비밀번호를 변경했어요. 새 비밀번호로 로그인해 주세요.",
    });
  } catch (error) {
    return next(error);
  }
});

router.use((error, _req, res, _next) => {
  console.error("Account recovery request failed", error.code ?? error.name);
  res.status(503).json({
    message: "계정 찾기를 지금 이용할 수 없어요. 잠시 후 다시 시도해 주세요.",
  });
});

module.exports = router;
