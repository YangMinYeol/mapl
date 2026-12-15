const express = require("express");
const { createHash, randomBytes } = require("node:crypto");
const bcrypt = require("bcrypt");
const db = require("../db");
const { insertUser, mapUserRow } = require("../model/userModel");
const {
  issueSession,
  readNickname,
  getNicknameError,
  isNicknameConflict,
} = require("../controller/userController");

const providers = {
  google: {
    authorization: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    profile: "https://openidconnect.googleapis.com/v1/userinfo",
    scope: "openid profile",
    identity: (data) => ({ subject: data.sub }),
  },
  kakao: {
    authorization: "https://kauth.kakao.com/oauth/authorize",
    token: "https://kauth.kakao.com/oauth/token",
    profile: "https://kapi.kakao.com/v2/user/me",
    identity: (data) => ({ subject: data.id == null ? null : String(data.id) }),
  },
};
const digest = (value) =>
  createHash("sha256").update(value).digest("base64url");
const opaqueToken = () => randomBytes(32).toString("base64url");
const isToken = (value) =>
  typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);

function configuration(name) {
  if (!Object.hasOwn(providers, name)) return null;
  const prefix = name.toUpperCase();
  const clientId = process.env[`${prefix}_CLIENT_ID`];
  const secret = process.env[`${prefix}_CLIENT_SECRET`];
  const origin = process.env.SOCIAL_CALLBACK_ORIGIN;
  if (!clientId || !secret || !origin) return null;
  return {
    ...providers[name],
    clientId,
    secret,
    callback: new URL(`/api/social/${name}/callback`, origin).toString(),
  };
}

async function getIdentity(provider, code) {
  const response = await fetch(provider.token, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: provider.callback,
      client_id: provider.clientId,
      client_secret: provider.secret,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("OAuth token exchange failed");
  const { access_token: accessToken } = await response.json();
  if (!accessToken) throw new Error("OAuth access token missing");
  const profile = await fetch(provider.profile, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!profile.ok) throw new Error("OAuth profile request failed");
  return provider.identity(await profile.json());
}

module.exports = function socialRoutes(allowedOrigins) {
  const router = express.Router();
  const unavailable = (res) =>
    res
      .status(503)
      .json({ message: "현재 이 소셜 로그인을 이용할 수 없어요." });
  router.use((_req, res, next) => {
    res.set({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
    next();
  });

  router.get("/:provider/start", async (req, res) => {
    const { origin, challenge } = req.query;
    if (!allowedOrigins.has(origin) || !isToken(challenge))
      return res.sendStatus(400);
    const failed = new URL(
      "/social-login#error=unavailable",
      origin,
    ).toString();
    try {
      const provider = configuration(req.params.provider);
      if (!provider)
        return res.redirect(
          new URL("/social-login#error=not-configured", origin).toString(),
        );
      const state = opaqueToken();
      await db.query("DELETE FROM social_exchange WHERE expires_at <= now()");
      await db.query(
        `INSERT INTO social_exchange(digest, provider, frontend_origin, challenge)
        VALUES ($1, $2, $3, $4)`,
        [digest(state), req.params.provider, origin, challenge],
      );
      const target = new URL(provider.authorization);
      target.search = new URLSearchParams({
        client_id: provider.clientId,
        redirect_uri: provider.callback,
        response_type: "code",
        state,
      }).toString();
      if (provider.scope) target.searchParams.set("scope", provider.scope);
      return res.redirect(target.toString());
    } catch (error) {
      console.error(
        "Social login start failed",
        req.params.provider,
        error.code ?? error.name,
      );
      return res.redirect(failed);
    }
  });

  router.get("/:provider/callback", async (req, res) => {
    const { code, state } = req.query;
    if (!isToken(state)) return res.sendStatus(400);
    let destination;
    try {
      const {
        rows: [exchange],
      } = await db.query(
        `
        DELETE FROM social_exchange
        WHERE digest = $1 AND provider = $2 AND subject IS NULL AND expires_at > now()
        RETURNING frontend_origin, challenge
      `,
        [digest(state), req.params.provider],
      );
      if (!exchange || !allowedOrigins.has(exchange.frontend_origin))
        return res.sendStatus(400);
      destination = new URL("/social-login", exchange.frontend_origin);
      const provider = configuration(req.params.provider);
      if (!provider || typeof code !== "string" || !code) {
        destination.hash = "error=cancelled";
        return res.redirect(destination.toString());
      }
      const identity = await getIdentity(provider, code);
      if (!identity.subject) {
        destination.hash = "error=unavailable";
        return res.redirect(destination.toString());
      }
      const ticket = opaqueToken();
      await db.query(
        `INSERT INTO social_exchange(digest, provider, frontend_origin, challenge, subject)
        VALUES ($1, $2, $3, $4, $5)`,
        [
          digest(ticket),
          req.params.provider,
          exchange.frontend_origin,
          exchange.challenge,
          identity.subject,
        ],
      );
      destination.hash = new URLSearchParams({ ticket }).toString();
      return res.redirect(destination.toString());
    } catch (error) {
      console.error(
        "Social login callback failed",
        req.params.provider,
        error.code ?? error.name,
      );
      if (!destination) return unavailable(res);
      destination.hash = "error=unavailable";
      return res.redirect(destination.toString());
    }
  });

  // 로그인을 시작한 탭이 보관한 검증값과 대조한 뒤 일회용 교환권으로 세션을 발급한다.
  router.post("/exchange", async (req, res) => {
    const origin = req.get("Origin");
    const { ticket, verifier, nickname } = req.body ?? {};
    if (!allowedOrigins.has(origin) || !isToken(ticket) || !isToken(verifier))
      return res.sendStatus(400);
    res.set("Cache-Control", "no-store");
    let client;
    try {
      client = await db.connect();
      await client.query("BEGIN");
      const {
        rows: [exchange],
      } = await client.query(
        `
        SELECT digest, provider, subject FROM social_exchange
        WHERE digest = $1 AND challenge = $2 AND frontend_origin = $3 AND subject IS NOT NULL AND expires_at > now()
        FOR UPDATE
      `,
        [digest(ticket), digest(verifier), origin],
      );
      if (!exchange) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          message: "소셜 로그인 요청이 만료됐어요. 다시 시도해 주세요.",
        });
      }
      // 같은 소셜 계정으로 동시에 가입해도 먼저 만든 계정을 다음 요청에서 사용한다.
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))",
        [exchange.provider, exchange.subject],
      );
      const {
        rows: [existing],
      } = await client.query(
        `
        SELECT u.* FROM social_identity s JOIN users u ON u.id = s.user_id
        WHERE s.provider = $1 AND s.subject = $2
      `,
        [exchange.provider, exchange.subject],
      );

      let user = existing;
      if (!user) {
        const normalizedNickname = readNickname(nickname);
        const nicknameError = getNicknameError(normalizedNickname);
        if (nickname === undefined || nicknameError) {
          // 닉네임 입력 후 같은 교환권으로 가입을 마칠 수 있도록 잠금만 해제한다.
          await client.query("ROLLBACK");
          if (nickname === undefined) return res.json({ needsNickname: true });
          return res.status(400).json({ message: nicknameError });
        }
        const id = await insertUser(client, {
          userId: `s${randomBytes(7).toString("hex")}`,
          nickname: normalizedNickname,
          password: await bcrypt.hash(opaqueToken(), 10),
        });
        await client.query(
          "INSERT INTO social_identity(provider, subject, user_id) VALUES ($1, $2, $3)",
          [exchange.provider, exchange.subject, id],
        );
        ({
          rows: [user],
        } = await client.query("SELECT * FROM users WHERE id = $1", [id]));
      }
      await client.query("DELETE FROM social_exchange WHERE digest = $1", [
        exchange.digest,
      ]);
      await client.query("COMMIT");
      return issueSession(res, { ...mapUserRow(user), socialOnly: true });
    } catch (error) {
      if (client) await client.query("ROLLBACK").catch(() => {});
      if (isNicknameConflict(error))
        return res
          .status(409)
          .json({ message: "이미 사용 중인 닉네임이에요." });
      console.error("Social login exchange failed", error.code ?? error.name);
      return unavailable(res);
    } finally {
      client?.release();
    }
  });

  return router;
};
