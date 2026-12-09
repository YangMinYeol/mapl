const bcrypt = require("bcrypt");
const { createHmac } = require("node:crypto");
const jwt = require("jsonwebtoken");
const userModel = require("../model/userModel");
const { isCurrentSession } = require("../model/sessionModel");
const {
  retryAfter,
  recordFailure,
  clearFailures,
} = require("../util/loginAttempts");

const SALT_ROUNDS = 10;
const TOKEN_EXPIRATION = "1h";
const REFRESH_TOKEN_EXPIRATION = "1d";
const LOGIN_FAIL_MESSAGE = "아이디 또는 비밀번호를 다시 한번 확인해 주세요.";
const signupFields = {
  userId: [
    /^[a-zA-Z][a-zA-Z0-9]{7,15}$/,
    "영문자로 시작하는 영문·숫자 8~16자를 입력해 주세요.",
  ],
  password: [
    /^(?=.*[a-zA-Z])(?=.*[!@#$%^*+=.-])(?=.*[0-9]).{8,15}$/,
    "영문, 숫자, 특수문자를 포함해 8~15자로 입력해 주세요.",
  ],
  email: [
    /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
    "이메일 형식을 확인해 주세요.",
  ],
};

function nicknameConflict(error) {
  return error.code === "23505" && error.constraint === "users_nickname_unique";
}

function readNickname(value) {
  return typeof value === "string" ? value.trim() : "";
}

function getNicknameError(nickname) {
  if (!nickname) return "닉네임을 입력해 주세요.";
  if (/[^가-힣a-zA-Z0-9]/.test(nickname))
    return "닉네임에는 한글, 영문, 숫자만 사용할 수 있어요.";
  if (nickname.length < 2 || nickname.length > 12)
    return "닉네임은 2~12자로 입력해 주세요.";
  return "";
}

function issueSession(res, user) {
  if (user.role === "demo" || user.role === "author") {
    return res.status(401).json({ message: LOGIN_FAIL_MESSAGE });
  }
  const claims = {
    id: user.id,
    userId: user.userId,
    version: user.sessionVersion,
  };
  const accessToken = jwt.sign(claims, process.env.ACCESS_TOKEN_SECRET, {
    expiresIn: TOKEN_EXPIRATION,
  });

  const refreshToken = jwt.sign(claims, process.env.REFRESH_TOKEN_SECRET, {
    expiresIn: REFRESH_TOKEN_EXPIRATION,
  });

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true, // 클라이언트 측에서 쿠키를 읽을 수 없도록
    secure: true, // HTTPS 환경에서만 쿠키 전송
    sameSite: "None", // Cross-site 요청에 대해 쿠키를 전송
    path: "/",
  });

  const {
    password: userPassword,
    sessionVersion,
    ...userWithoutPassword
  } = user;
  return res.status(200).json({ user: userWithoutPassword, accessToken });
}

// 남은 시간은 클라이언트가 같은 기준으로 안내할 수 있게 초 단위로 반환한다.
function loginWait(res, seconds) {
  res.set("Retry-After", String(seconds));
  return res
    .status(429)
    .json({ message: `여러 번 틀렸어요. ${seconds}초 후 다시 시도해 주세요.` });
}

// 로그인
async function login(req, res) {
  const { userId, password } = req.body ?? {};
  if (
    typeof userId !== "string" ||
    !userId ||
    userId.length > 16 ||
    typeof password !== "string" ||
    !password ||
    Buffer.byteLength(password) > 72
  ) {
    return res.status(401).json({ message: LOGIN_FAIL_MESSAGE });
  }

  const key = JSON.stringify([req.ip, userId]);
  const remaining = retryAfter(key);
  if (remaining) return loginWait(res, remaining);
  try {
    const [user] = await userModel.getUserInfo(userId);
    const isPasswordValid =
      user?.password && (await bcrypt.compare(password, user.password));
    const waiting = retryAfter(key);
    if (waiting) return loginWait(res, waiting);
    if (
      !isPasswordValid ||
      user.role === "author" ||
      (user.role === "demo" && !["test1", "test2"].includes(userId))
    ) {
      const seconds = recordFailure(key);
      if (seconds) return loginWait(res, seconds);
      return res.status(401).json({ message: LOGIN_FAIL_MESSAGE });
    }
    clearFailures(key);
    if (user.role === "demo") {
      res.clearCookie("refreshToken", {
        httpOnly: true,
        secure: true,
        sameSite: "None",
        path: "/",
      });
      return res.json({ demoProfile: user.userId });
    }
    return issueSession(res, user);
  } catch (error) {
    console.error("로그인 오류:", error);
    return res
      .status(500)
      .json({ message: "로그인 중 문제가 발생하였습니다." });
  }
}

// 아이디, 이메일 중복확인
async function checkUserIdOrEmail(req, res) {
  const { field, value } = req.body;
  if ((field !== "userId" && field !== "email") || typeof value !== "string") {
    return res
      .status(400)
      .json({ message: "아이디 또는 이메일만 확인할 수 있습니다." });
  }
  const queryField = field === "userId" ? "user_id" : field;

  try {
    const result = await userModel.checkUserIdOrEmailExist(queryField, value);
    const count = parseInt(result.rows[0].count, 10);
    return res.status(200).json({ isDuplicate: count > 0 });
  } catch (error) {
    console.error("아이디/이메일 중복 확인 오류:", error);
    return res
      .status(500)
      .json({ message: "아이디/이메일 중복 확인중 문제가 발생하였습니다." });
  }
}

// 회원가입
async function signup(req, res) {
  const { userId, password, email } = req.body ?? {};
  try {
    // 구형 DB에서는 닉네임만 생략한다.
    const enabled = await userModel.hasNicknameColumn();
    const nickname = enabled ? readNickname(req.body?.nickname) : undefined;
    const nicknameError = enabled && getNicknameError(nickname);
    if (nicknameError) {
      return res
        .status(400)
        .json({ field: "nickname", message: nicknameError });
    }
    for (const [field, [pattern, message]] of Object.entries(signupFields)) {
      const value = req.body?.[field];
      if (
        typeof value !== "string" ||
        !pattern.test(value) ||
        (field === "email" && value.length > 100)
      ) {
        return res.status(400).json({ field, message });
      }
    }
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    await userModel.createUser({
      userId,
      password: hashedPassword,
      nickname,
      email,
    });

    return res.status(200).json({ message: "회원가입이 완료되었습니다." });
  } catch (error) {
    if (error.code === "USER_ID_TAKEN") {
      return res
        .status(409)
        .json({ field: "userId", message: "이미 사용 중인 아이디예요." });
    }
    if (nicknameConflict(error)) {
      return res
        .status(409)
        .json({ field: "nickname", message: "이미 사용 중인 닉네임이에요." });
    }
    if (error.code === "EMAIL_ALREADY_REGISTERED") {
      return res
        .status(409)
        .json({ field: "email", message: "이미 사용 중인 이메일이에요." });
    }
    console.error("회원가입 오류:", error);
    return res
      .status(500)
      .json({ message: "회원가입중 오류가 발생하였습니다." });
  }
}

async function getSignupOptions(_req, res) {
  res.set("Cache-Control", "no-store");
  try {
    return res.json({ nicknameRequired: await userModel.hasNicknameColumn() });
  } catch (error) {
    console.error("회원가입 설정 조회 오류:", error);
    return res
      .status(500)
      .json({ message: "회원가입 설정을 불러오지 못했어요." });
  }
}

async function getNickname(req, res) {
  res.set("Cache-Control", "no-store");
  try {
    const record = await userModel.getNickname(req.user.id);
    if (!record)
      return res.status(404).json({ message: "계정을 찾을 수 없어요." });
    return res.json(record);
  } catch (error) {
    console.error("닉네임 조회 오류:", error);
    return res.status(500).json({ message: "닉네임을 불러오지 못했어요." });
  }
}

async function updateNickname(req, res) {
  const nickname = readNickname(req.body.nickname);
  const nicknameError = getNicknameError(nickname);
  if (nicknameError) return res.status(400).json({ message: nicknameError });

  try {
    const updated = await userModel.updateNickname(req.user.id, nickname);
    if (!updated)
      return res.status(404).json({ message: "계정을 찾을 수 없어요." });
    return res.json(updated);
  } catch (error) {
    if (nicknameConflict(error))
      return res.status(409).json({ message: "이미 사용 중인 닉네임이에요." });
    console.error("닉네임 변경 오류:", error);
    return res.status(500).json({ message: "닉네임을 변경하지 못했어요." });
  }
}

// 리프레시 토큰으로 액세스 토큰 재발급
async function refreshToken(req, res) {
  const refreshToken = req.cookies.refreshToken;

  if (!refreshToken) {
    console.log("리프레시 토큰이 없습니다.");
    return res.status(401).json({ message: "리프레시 토큰이 없습니다." });
  }

  try {
    const decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
    if (!(await isCurrentSession(decoded))) {
      res.clearCookie("refreshToken", {
        httpOnly: true,
        secure: true,
        sameSite: "None",
        path: "/",
      });
      return res.status(401).json({ message: "다시 로그인해 주세요." });
    }

    const newAccessToken = jwt.sign(
      { id: decoded.id, userId: decoded.userId, version: decoded.version },
      process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: TOKEN_EXPIRATION },
    );

    return res.status(200).json({ accessToken: newAccessToken });
  } catch (error) {
    if (!(error instanceof jwt.JsonWebTokenError)) {
      console.error("세션 갱신 실패", error.code ?? error.name);
      return res.status(503).json({
        message: "로그인 상태를 확인할 수 없어요. 잠시 후 다시 시도해 주세요.",
      });
    }
    const isTokenExpired = error.name === "TokenExpiredError";
    const statusCode = isTokenExpired ? 401 : 403;
    const errorMessage = isTokenExpired
      ? "리프레시 토큰이 만료되었습니다."
      : "리프레시 토큰이 유효하지 않습니다.";

    console.error(errorMessage, error);
    return res.status(statusCode).json({ message: errorMessage });
  }
}

// 비밀번호가 바뀌면 이전에 발급한 회원정보 확인 증명도 무효가 된다.
function profileKey(passwordHash) {
  return createHmac("sha256", process.env.ACCESS_TOKEN_SECRET)
    .update("profile:" + passwordHash)
    .digest();
}

// 일반 회원의 정보 변경과 탈퇴는 현재 비밀번호 확인을 거쳐야 한다.
async function requireProfileVerification(req, res, next) {
  try {
    const account = await userModel.getProfileIdentity(req.user.id);
    if (account?.social) return next();
    if (account?.password && req.get("X-Profile-Verification")) {
      jwt.verify(
        req.get("X-Profile-Verification"),
        profileKey(account.password),
        {
          algorithms: ["HS256"],
          audience: "profile-edit",
          subject: String(req.user.id),
        },
      );
      return next();
    }
  } catch (error) {
    if (!(error instanceof jwt.JsonWebTokenError)) return next(error);
  }
  return res.status(403).json({
    type: "PROFILE_VERIFICATION_REQUIRED",
    message: "현재 비밀번호를 다시 확인해 주세요.",
  });
}

// 비밀번호 확인
async function verifyPassword(req, res) {
  const { password } = req.body ?? {};
  res.set("Cache-Control", "no-store");
  try {
    const account = await userModel.getProfileIdentity(req.user.id);
    const isPasswordValid =
      typeof password === "string" &&
      password.length > 0 &&
      Buffer.byteLength(password) <= 72 &&
      account?.password &&
      !account.social &&
      (await bcrypt.compare(password, account.password));

    if (!isPasswordValid) {
      return res.status(401).json({
        type: "INVALID_PASSWORD",
        message: "비밀번호를 확인해주세요.",
      });
    }
    const verification = jwt.sign({}, profileKey(account.password), {
      audience: "profile-edit",
      subject: String(req.user.id),
      expiresIn: REFRESH_TOKEN_EXPIRATION,
    });
    return res.json({ verification });
  } catch (error) {
    console.error("비밀번호 검증 오류:", error);
    return res
      .status(500)
      .json({ message: "비밀번호 검증중 문제가 발생하였습니다." });
  }
}

// 회원탈퇴
async function deleteAccount(req, res) {
  try {
    const id = req.user.id;
    const result = await userModel.deleteAccount(id);
    if (!result.rowCount)
      return res.status(403).json({ message: "탈퇴할 수 없는 계정입니다." });
    return res.status(200).json({ message: "회원탈퇴가 완료되었습니다." });
  } catch (error) {
    console.error("회원탈퇴 오류:", error);
    return res
      .status(500)
      .json({ message: "회원탈퇴중 문제가 발생하였습니다." });
  }
}

// 회원 정보 수정
async function updateProfile(req, res) {
  try {
    const id = req.user.id;
    const { password, email } = req.body;
    if (
      typeof password !== "string" ||
      !signupFields.password[0].test(password)
    ) {
      return res.status(400).json({ message: signupFields.password[1] });
    }
    if (
      typeof email !== "string" ||
      email.length > 100 ||
      !signupFields.email[0].test(email)
    ) {
      return res.status(400).json({ message: signupFields.email[1] });
    }
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    const updated = await userModel.updateProfile({
      id,
      sessionVersion: req.user.sessionVersion,
      password: hashedPassword,
      email,
    });
    if (!updated) {
      if (!(await isCurrentSession({ id, version: req.user.sessionVersion }))) {
        return res.status(401).json({ message: "다시 로그인해 주세요." });
      }
      return res
        .status(403)
        .json({ message: "일반 회원만 이메일과 비밀번호를 변경할 수 있어요." });
    }
    return res
      .status(200)
      .json({ message: "회원 정보 수정이 완료되었습니다." });
  } catch (error) {
    if (error.code === "EMAIL_ALREADY_REGISTERED") {
      return res.status(409).json({ message: "이미 사용 중인 이메일이에요." });
    }
    console.error("회원 정보 수정 오류:", error);
    return res
      .status(500)
      .json({ message: "회원 정보 수정중 문제가 발생하였습니다." });
  }
}

module.exports = {
  login,
  issueSession,
  readNickname,
  getNicknameError,
  isNicknameConflict: nicknameConflict,
  checkUserIdOrEmail,
  signup,
  refreshToken,
  verifyPassword,
  requireProfileVerification,
  deleteAccount,
  updateProfile,
  updateNickname,
  getNickname,
  getSignupOptions,
};
