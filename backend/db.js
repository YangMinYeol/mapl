require("dotenv").config(); // .env 파일 로드

const { Pool } = require("pg");

const pool = new Pool({
  host: process.env.PG_HOST,
  port: process.env.PG_PORT,
  database: process.env.PG_DATABASE,
  user: process.env.PG_USER,
  password: process.env.PG_PASSWORD,
  ssl: {
    rejectUnauthorized: false,
  },
});

// 대기 중인 연결이 끊기면 풀에서 해당 연결을 제거한다.
pool.on("error", (error) => {
  console.error("PostgreSQL 유휴 연결 오류:", error.code ?? error.name);
});

// 연결 테스트 (옵션)
pool
  .connect()
  .then((client) => {
    console.log("PostgreSQL 연결 성공");
    client.release(); // 테스트 후 커넥션 반환
  })
  .catch((err) => console.error("PostgreSQL 연결 오류:", err));

module.exports = pool;
