const minute = 60_000;
const windowMs = 10 * minute;
const failures = new Map();

// 같은 IP와 아이디의 대기 시간만 확인한다. 재시도해도 종료 시각은 그대로다.
function retryAfter(key, now = Date.now()) {
  const entry = failures.get(key);
  if (!entry?.blockedUntil) return 0;
  if (entry.blockedUntil > now)
    return Math.ceil((entry.blockedUntil - now) / 1000);
  failures.delete(key);
  return 0;
}

// 최근 10분 동안의 실패만 세고, 다섯 번째 실패부터 1분간 제한한다.
function recordFailure(key, now = Date.now()) {
  const remaining = retryAfter(key, now);
  if (remaining) return remaining;
  const times = (failures.get(key)?.times ?? []).filter(
    (time) => time > now - windowMs,
  );
  times.push(now);
  if (!failures.has(key) && failures.size >= 10_000)
    failures.delete(failures.keys().next().value);
  failures.set(key, {
    times,
    blockedUntil: times.length >= 5 ? now + minute : 0,
  });
  return retryAfter(key, now);
}

// 로그인 성공 후에는 이전 오타를 다음 시도에 합산하지 않는다.
function clearFailures(key) {
  failures.delete(key);
}

const cleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, { times, blockedUntil }] of failures) {
    if ((blockedUntil || times.at(-1) + windowMs) <= now) failures.delete(key);
  }
}, windowMs);
cleanup.unref();

module.exports = { retryAfter, recordFailure, clearFailures };
