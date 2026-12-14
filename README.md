# Mapl (마플 My Planner)

## 기술 스택

#### Frontend

![React](https://img.shields.io/badge/React-61DAFB?style=for-the-badge&logo=react&logoColor=black) ![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)

#### Backend

![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=node.js&logoColor=white) ![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white) ![JWT](https://img.shields.io/badge/JWT-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)

#### Data & UI

![Zustand](https://img.shields.io/badge/Zustand-433E38?style=for-the-badge) ![Recharts](https://img.shields.io/badge/Recharts-22B5BF?style=for-the-badge) ![dnd kit](https://img.shields.io/badge/dnd--kit-FF3E00?style=for-the-badge) ![date-fns](https://img.shields.io/badge/date--fns-770C56?style=for-the-badge)

#### Integrations

![Cloudinary](https://img.shields.io/badge/Cloudinary-3448C5?style=for-the-badge&logo=cloudinary&logoColor=white) ![Daum Postcode](https://img.shields.io/badge/Daum_Postcode-FEE500?style=for-the-badge&logoColor=black)

#### Deployment

![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white) ![Render](https://img.shields.io/badge/Render-46E3B7?style=for-the-badge&logo=render&logoColor=white) ![Neon](https://img.shields.io/badge/Neon-00E699?style=for-the-badge&logo=neon&logoColor=white) ![UptimeRobot](https://img.shields.io/badge/UptimeRobot-2ECC71?style=for-the-badge&logo=uptimerobot&logoColor=white)

---

## 프로젝트 소개

달력을 중심으로 일정을 메모로 기록하고, 필요할 땐 그날의 수입·지출까지 함께 확인할 수 있는 개인용 플래너입니다.

### 주제 선정 이유

- 회사 업무와 개인 메모를 동시에 편하게 쓸 수 있는 메모장이 필요해서 만들기 시작
- 일정과 지출을 한 달력에서 직관적으로 함께 보고 싶었음

### 프로젝트 정보

| 항목      | 내용                                              |
| --------- | ------------------------------------------------- |
| 형태      | 개인 프로젝트 (기획 · 설계 · 개발 · 배포 1인 진행) |
| 개발 기간 | 2025.01 ~ 2025.08 |

---

## 실행 방법 & 테스트 계정

### 배포 사이트에서 바로 체험하기

**배포 링크**: [https://mapl.vercel.app/](https://mapl.vercel.app/)

> Render 무료 플랜 특성상 초기 접속 시 서버 활성화로 잠시 지연될 수 있습니다.

| 구분      | 아이디    | 비밀번호                                                |
| --------- | --------- | -------------------------------------------------------- |
| 테스트 계정 | `mapltest3` | <details><summary>보기</summary>mapltest3#</details> |

---

### 일반 로그인 시도 제한

- 같은 IP와 아이디로 10분 안에 5번 실패하면 1분 뒤 다시 시도할 수 있다. 성공하면 해당 조합의 실패 기록을 지운다.
- 실패 기록은 백엔드 프로세스 메모리에 보관한다. 서버를 재시작하면 초기화되며, 여러 인스턴스를 운영할 경우 각 인스턴스가 따로 집계한다.
- 프록시 뒤에 배포할 때는 실제 요청 경로를 확인하고 백엔드의 `TRUSTED_PROXY_CIDRS`에 신뢰할 프록시 주소 범위를 쉼표로 구분해 설정한다. 배포 점검에서는 서로 다른 네트워크의 요청이 같은 방문자로 집계되지 않는지 확인한다.

### 구글·카카오 로그인 설정

배포 전에 대상 DB의 닉네임과 소셜 계정 연결 스키마를 확인한다. 일반 회원만 이메일을 저장하므로 DB에서 이메일에 빈 값을 허용해야 한다. 기존 이름·주소 컬럼이 필수라면 먼저 필수 제약을 풀고, 앱 배포와 백업을 확인한 뒤 컬럼을 삭제한다. 운영 변경용 SQL은 별도로 관리한다.

- 백엔드 환경 변수에 `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `KAKAO_CLIENT_ID`, `KAKAO_CLIENT_SECRET`을 설정한다. 카카오의 Client ID에는 REST API 키를 사용한다.
- `SOCIAL_CALLBACK_ORIGIN`은 백엔드 주소다. 로컬 테스트 예시는 `http://localhost:5000`이다.
- 각 콘솔에 백엔드 콜백 주소를 그대로 등록한다. 구글은 `/api/social/google/callback`, 카카오는 `/api/social/kakao/callback`을 사용한다. 카카오 로그인은 이메일 동의 항목 없이 활성화한다.
- 소셜 첫 가입에서는 마플 닉네임을 정한다. 구글·카카오 계정의 고유 ID로 다시 로그인하며 이메일은 일반 가입에서만 받는다.

### 일반 회원 계정 복구 설정

- 로컬에서는 백엔드 환경변수에 `GMAIL_USER`와 `GMAIL_APP_PASSWORD`를 설정하면 Nodemailer로 발송한다. `ACCOUNT_RECOVERY_ORIGIN`은 로컬 프런트엔드 주소인 `http://localhost:5173`으로 설정한다.
- 로컬에서 연결할 DB에 계정 복구용 SQL `013_account_recovery.sql`을 적용한다. 이 SQL은 운영 변경 파일과 함께 별도로 관리한다.
- 공개 배포에서는 발송 서비스, 발신 주소, 아이디 공개 범위를 확정한 뒤 `ACCOUNT_RECOVERY_ENABLED=true`로 켠다. Render 무료 환경에서는 SMTP 포트가 제한되므로 HTTPS 발송 경로를 사용한다. [Render SMTP 안내](https://render.com/articles/can-i-send-email-over-smtp-from-render)
- Brevo에서 발신 이메일을 등록하고 발송용 API 키를 만든다. Render 백엔드에 `BREVO_API_KEY`에는 발급받은 키, `ACCOUNT_RECOVERY_FROM`에는 등록한 발신 이메일, `ACCOUNT_RECOVERY_ORIGIN`에는 프런트엔드 주소 `https://mapl.vercel.app`을 설정한다. [Brevo 발신자 등록](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email) · [Brevo API 키 발급](https://help.brevo.com/hc/en-us/articles/209467485-Create-and-manage-your-API-keys)
- 일반 회원은 등록 이메일로 화면에서 아이디를 확인할 수 있다. 비밀번호 찾기는 아이디와 이메일을 확인한 뒤 5분 동안 유효한 일회용 링크를 보낸다. 비밀번호를 재설정하면 이전 로그인 세션은 종료된다.
- 운영 재설정 메일은 마플 전체에서 한국시간 기준 하루 100통까지 요청할 수 있다. 이후에는 비밀번호 찾기 화면에서 자정 이후 이용할 수 있다고 안내한다.

## 핵심 기능

### 회원가입 · 로그인

![회원가입 · 로그인](.github/readme-images/회원가입.png)

- **API 요청 중 401이 발생하면 자동으로 토큰을 재발급받아 재시도** - accessToken이 만료돼 401이 오면 httpOnly 쿠키에 저장된 refreshToken으로 새 토큰을 받아 원래 요청을 자동으로 재시도합니다.
- **세션 만료는 별도로 구분해서 처리** - 세션이 만료된 경우만 따로 구분해 자동 로그아웃 후 로그인 페이지로 보내고, 그 외 에러는 공통 모달로 안내합니다.
- **아이디·이메일 중복 확인을 동시에 요청** - 회원가입 제출 시 두 검사를 순차가 아니라 병렬로 보내 응답을 기다립니다.
- **필드별 정규식 실시간 검증 + 비밀번호 확인 양방향 동기화** - 비밀번호를 다시 입력하면 이미 입력해둔 비밀번호 확인 필드도 즉시 재검증됩니다.
- **Daum 우편번호 API로 실제 주소 입력 지원** - 검색 팝업에서 고른 주소가 우편번호·주소 필드에 자동으로 채워집니다.

### 메모

![메모](.github/readme-images/메모.png)

- **메모 동기화로 여러 메모를 한 번에 관리** - 메모를 서로 동기화해두면 수정·완료 체크·삭제가 한 번에 반영되고, 필요 없어지면 동기화를 해제할 수도 있습니다.
- **여러 주에 걸친 일정도 하나의 막대처럼 이어 보이게 렌더링** - 달력이 주 단위로 줄바뀌어도 시작일과 각 주의 첫 칸에서만 라벨을 다시 표시하고, 시작·종료일에만 모서리를 둥글게 처리해 자연스럽게 이어지도록 만들었습니다.
- **미루기 버튼 한 번으로 일정 조정** - 미처 처리하지 못한 일정을 미루기 버튼 하나로 다음날로 미룰 수 있습니다.

### 가계부

![가계부](.github/readme-images/가계부.png)

- **카테고리 삭제 시 트랜잭션으로 데이터 정합성 유지** - 삭제 전에 해당 카테고리의 내역을 전부 기본(`기타`) 카테고리로 옮기고 나서 삭제하도록 하나의 트랜잭션으로 묶어, 고아 데이터 없이 안전하게 삭제됩니다.
- **드래그 앤 드롭 순서 변경도 트랜잭션으로 일괄 반영** - 바뀐 순서 목록을 하나의 트랜잭션 안에서 순서대로 업데이트합니다.
- **파이 차트로 카테고리 비중 시각화** - Day/Week/Month/Year/Total 단위로 집계를 바꿔가며 수입·지출 비중을 확인할 수 있습니다.

### 게시판

![게시판](.github/readme-images/게시판.png)

- **게시판 컴포넌트를 재사용해 3개 게시판 구성** - 헤더·목록·본문·하단·탭 컴포넌트를 공지사항·자유게시판·오류 보고가 그대로 공유하고, 오류 보고에만 유형 분류와 진행상태 변경이 추가로 붙습니다.
- **이미지 여러 장을 한 번의 쿼리로 조회** - 게시글마다 이미지를 따로 쿼리하지 않고 한 번에 배열로 묶어 가져와 쿼리 횟수를 줄였습니다.
- **페이지 단위로 잘라서 불러오는 페이지네이션** - 페이지당 15개씩 잘라서 불러옵니다.

## 아키텍처

**파일 관리 방법**: 계층형(Layered) 구조

- 백엔드: `route → controller → model` — 요청 흐름을 그대로 폴더 구조에 대응
- 프론트엔드: 역할(페이지 · 컴포넌트 · 상태 · API) 기준 최상위 분리, `components`만 도메인별 하위 분리

**선택 이유**

- 혼자 처음부터 끝까지 만드는 프로젝트라, 기능별로 쪼개는 구조보다 요청 하나가 어디서 어디로 흐르는지 추적하기 쉬운 전통적 계층형 구조를 택함

```text
backend/
├── route/              # 도메인별 API 라우트 (user, memo, accountBook 등 10개)
├── controller/         # 요청 처리 및 응답 반환
├── model/               # DB 접근 계층 — pg.Pool 직접 쿼리 (ORM 없음)
├── middleware/          # JWT 인증 · multer+Cloudinary 업로드
├── db.js                 # PostgreSQL 커넥션 풀 설정
└── server.js              # Express 진입점

frontend/src/
├── api/                 # 서버 API 요청 함수 (도메인별)
├── components/          # UI 컴포넌트 (도메인별 하위 폴더)
│   ├── calendar/
│   ├── memo/
│   ├── account-book/
│   ├── account-book-category/
│   ├── board/
│   ├── dashboard/
│   ├── user/
│   ├── layout/
│   ├── link/
│   └── common/
├── context/             # React Context (전역 인증 상태)
├── stores/              # Zustand 전역 상태
├── hooks/                # 커스텀 훅
├── pages/                # 페이지 단위 컴포넌트
├── constants/ · util/ · styles/ · assets/
└── App.jsx               # 라우팅 및 레이아웃 포함 진입점
```
