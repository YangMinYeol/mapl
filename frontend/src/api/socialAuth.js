const API_URL = import.meta.env.VITE_API_URL;
const key = "mapl:social-auth";
const encode = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

// 확인값 원본은 이 탭에 보관하고 해시만 서버에 보내, 돌아왔을 때 같은 탭에서 로그인을 마친다.
export async function startSocialLogin(provider, returnTo) {
  const verifier = encode(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = encode(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
    ),
  );
  sessionStorage.setItem(key, JSON.stringify({ verifier, returnTo }));
  const params = new URLSearchParams({
    origin: window.location.origin,
    challenge,
  });
  window.location.assign(`${API_URL}/api/social/${provider}/start?${params}`);
}

export function getSocialFlow() {
  try {
    return JSON.parse(sessionStorage.getItem(key)) ?? {};
  } catch {
    return {};
  }
}

export function clearSocialFlow() {
  sessionStorage.removeItem(key);
}

export async function exchangeSocialLogin({
  ticket,
  verifier,
  nickname,
  signal,
}) {
  const response = await fetch(`${API_URL}/api/social/exchange`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ticket, verifier, nickname }),
    signal,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(
      data.message ?? "소셜 로그인에 실패했어요. 다시 시도해 주세요.",
    );
  return data;
}
