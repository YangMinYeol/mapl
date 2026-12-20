<p align="center">
  <img src=".github/readme-images/cover.png" width="100%" alt="Mapl · 하루를 쓰고, 한 달을 읽다">
</p>

<p align="center">
  <strong>일정과 지출을 한 달력에 담는 개인 플래너</strong>
</p>

<p align="center">
  <a href="https://mapl.vercel.app/"><img src=".github/readme-images/home.png" width="133" alt="마플 바로가기"></a>
</p>

<table align="center">
  <thead>
    <tr>
      <th>구분</th>
      <th>아이디</th>
      <th>비밀번호</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td align="center">시연 계정</td>
      <td align="center"><code>mapldemo</code></td>
      <td align="center"><code>MaplDemo1!</code></td>
    </tr>
  </tbody>
</table>

<p align="center">
  <sub>시연 계정의 기록은 현재 브라우저에만 저장됩니다. 메모 가져오기와 게시글·댓글 작성은 개인 계정으로 로그인하면 사용할 수 있습니다.</sub>
</p>

<br>

## ✍️ 프로젝트 소개

PC 앞에 앉으면 가장 먼저 노트에 오늘 할 일을 적었습니다.
하나씩 끝낼 때마다 체크하고, 다 하지 못한 일은 다음 날 목록에 다시 옮겨 적었습니다.
하루 대부분을 PC 앞에서 보내는데, 이 일도 컴퓨터에서 조금 더 편하게 할 수 있지 않을까 싶어 마플(Mapl)을 만들었습니다.

이번 주에 처리할 일, 이달에 마무리할 일, 올해 이루고 싶은 목표는 미리 날짜를 정하기 어려웠습니다.
그래서 주간·월간·연간 계획에 먼저 적어 두고, 실행할 날이 정해지면 오늘 할 일로 가져올 수 있게 했습니다.
두 메모를 연결해 두면 오늘 목록에서 한 번만 체크해도 원래 계획에 완료가 반영됩니다.
미처 끝내지 못한 일은 다음 날로 미룰 수 있습니다.

달력을 만들고 나니 그날 무엇을 했는지 돌아보는 김에 어디에 돈을 썼는지도 함께 볼 수 있으면 좋겠다는 생각이 들었습니다.
그래서 날짜를 고르면 그날의 메모와 지출을 함께 볼 수 있게 가계부를 더했습니다.
달력 옆 대시보드에서는 일·주·월·연 단위로 기록을 돌아보고, 가계부는 선택한 기간에 카테고리별로 얼마를 썼는지 차트로 살펴볼 수 있습니다.

게시판은 사용하면서 떠오른 이야기나 불편한 점을 남길 수 있는 공간으로 만들었습니다.
특히 오류를 제보한 사람이 이후에 어떻게 처리됐는지 알 수 있으면 좋겠다고 생각했습니다.
그래서 공지와 자유 게시판을 두고, 오류 보고에서는 접수한 제보의 처리 상태를 확인할 수 있게 했습니다.

**1인 개발**　기획 · 디자인 · 프론트엔드 · 백엔드 · 배포

<br>

## 🖥️ 주요 기능

<sub>각 시연을 클릭하면 큰 화면으로 볼 수 있습니다.</sub>

[![메모 · React 공부 일정을 등록하고 시간과 색상을 지정한 뒤 달력에서 확인하는 과정](.github/readme-images/01-memo.webp)](.github/readme-images/01-memo.webp)

[![가계부 · 시간을 비워 둔 채 도서 구매 내역을 추가하고 목록과 지출 차트에서 확인하는 과정](.github/readme-images/02-ledger.webp)](.github/readme-images/02-ledger.webp)

[![가계부 카테고리 · 여행 항목을 만들고 색상을 지정한 뒤 드래그로 순서를 바꾸는 과정](.github/readme-images/03-category.webp)](.github/readme-images/03-category.webp)

[![게시판 · 공지사항과 자유게시판을 거쳐 오류 보고의 첨부 이미지와 관리자 답변을 확인하는 과정](.github/readme-images/04-board.webp)](.github/readme-images/04-board.webp)

<br>

## 🛠️ 기술적 고민과 해결 과정

### 01. 달력 일정 태그 배치 알고리즘

[![11월 5일에 코드 리뷰를 추가하면 화면 설계와 API 검토의 위치를 유지한 채 첫 줄의 빈칸에 표시됩니다.](.github/readme-images/layout.webp)](.github/readme-images/layout.webp)

#### 배경

여러 날 이어지는 일정과 종일 일정, 한 시간짜리 일정이 같은 날에 겹치기도 합니다.
이때 어떤 일정을 맨 위에 두고 나머지는 어떤 순서로 보여줘야 읽기 편할지 고민했습니다.

#### 구현

1. 여러 날에 걸친 일정
   - 시작일이 빠른 순서로 배치하고, 시작일이 같으면 더 긴 일정을 먼저 놓습니다.
   - 맨 윗줄부터 한 줄씩 살펴보며 시작일부터 종료일까지 모두 비어 있는 첫 줄에 일정을 놓습니다.
2. 하루 일정
   - 종일 일정을 먼저 놓고, 나머지는 시작 시각순으로 배치합니다.
   - 그날의 가장 위쪽 빈칸부터 채워 긴 일정 사이에 남은 한 칸도 활용합니다.

#### 구현 개선

처음에는 빈자리를 빠르게 찾으려고 날짜별로 사용 중인 줄 번호를 `Set`에 기록했습니다.
일정을 하나 놓을 때마다 태그 배열과 `Set`을 함께 갱신해야 했습니다.

코드를 다시 살펴보니 태그 배열의 인덱스가 달력의 줄 번호와 일치했습니다.
그래서 `Set`을 제거하고 `tagsByDate[날짜][행]`에서 빈칸을 직접 찾도록 바꿨습니다.

<br>

---

### 02. 기간별 메모 연결과 동기화

[![Week에서 포트폴리오 업데이트 선택 → 가져오기 → 연결 → Day에서 완료 → Week에서 완료 확인](.github/readme-images/bring.webp)](.github/readme-images/bring.webp)

#### 배경

이번 주에 할 일은 정했지만 어느 날 할지는 아직 모를 때가 많았습니다.
종이 다이어리의 주간 계획란에서 아이디어를 얻어, 일단 계획을 적어 두고 날짜가 정해지면 오늘 할 일로 가져올 수 있게 했습니다.

#### 구현

연간·월간·주간 계획에서 메모를 가져올 때 두 가지 방식 중 하나를 선택합니다.

- `연결`하면 오늘 할 일에서 한 번만 체크해도 처음 적어 둔 계획에 완료로 표시됩니다.
- `복사`하면 같은 내용의 새 메모가 생기고, 이후에는 두 메모를 따로 관리합니다.

각 메모는 고유 ID를 갖고, 연결할 때는 처음 작성한 메모의 ID를 `link`에 저장합니다.
연간 계획을 월간, 주간, 일간으로 차례로 가져와도 같은 `link`로 연결된 메모를 한 번에 찾을 수 있습니다.

오늘 할 일을 내일로 미뤄도 주간 계획의 기간은 그대로여야 하므로 동기화 범위를 나눴습니다.

| 관리 방식 | 항목 |
| --- | --- |
| 그룹 전체에 반영 | 메모 내용, 완료 상태 |
| 메모별로 관리 | 시작일과 종료일, 시간, 표시 색상 |

`연결 해제`를 선택하면 가져온 메모의 내용과 완료 상태를 유지한 채 따로 관리할 수 있습니다.

<br>

---

### 03. 시간대에 따른 날짜 표시와 월별 집계 개선

| 서울 기준 (UTC+9) | UTC 기준 |
| :---: | :---: |
| [![서울에서 점심 식사와 음악 스트리밍 결제가 모두 12월 1일에 표시됩니다.](.github/readme-images/time-seoul.webp)](.github/readme-images/time-seoul.webp) | [![UTC에서 점심 식사는 12월 1일에 남고 음악 스트리밍 결제는 11월 30일 오후 3시로 표시됩니다.](.github/readme-images/time-utc.webp)](.github/readme-images/time-utc.webp) |
| 점심값 · 12월 1일 | 점심값 · 12월 1일 |
| 구독료 · 12월 1일 00:00 | 구독료 · 11월 30일 15:00 |

#### 배경

서버와 사용자의 시간대가 다르면 달력에서 고른 날짜가 저장 후 하루씩 어긋나기도 했습니다.
가계부에서는 DB에 저장된 날짜로 거래를 집계해, 달력에는 12월 1일로 보이는 지출이 11월 합계에 포함되는 문제도 있었습니다.

#### 구현

- 메모는 날짜와 시각을 따로 저장하고, `하루 종일`이면 시작·종료 시각을 비워 둡니다.
- 가계부는 날짜와 시각을 함께 저장합니다.
  시간을 비워 둔 거래는 그날의 `00:00`으로 저장하고, 실제 자정 결제와 구분하기 위해 `has_time`을 `false`로 설정합니다.

메모 날짜는 서버에서 `YYYY-MM-DD` 형식으로 전달해 달력에서 선택한 날짜를 유지합니다.
가계부에서 날짜만 적은 거래는 입력한 날짜를 그대로 사용하고, 결제 시각까지 적은 거래는 사용자의 시간대로 환산합니다.

<br>

---

### 04. 동시 요청에 따른 토큰 갱신 중복 방지

#### 배경

로그인한 지 일정 시간이 지나면 토큰 만료 알림만 뜨고 다음 동작으로 이어지지 않는 경우가 있었습니다.
인증 흐름을 점검하다가 달력에서 메모와 가계부를 함께 불러올 때 토큰 갱신 요청이 중복되는 것을 발견했습니다.
액세스 토큰이 만료되면 `401` 응답을 받은 요청마다 갱신 API를 호출하고 있었습니다.

#### 구현

1. 토큰 만료 응답을 받으면 다른 요청이 이미 토큰을 갱신했는지 확인하고, 새 토큰이 있으면 재사용합니다.
2. 갱신이 필요하면 첫 요청이 갱신 작업의 `Promise`를 `pendingRefresh`에 저장합니다.
   같은 탭에서 뒤따르는 요청은 이 결과를 함께 기다립니다.
3. 새 토큰을 받으면 원래 요청을 한 번씩 다시 보냅니다.
4. 갱신 토큰도 만료됐다면 세션 만료를 한 번만 안내합니다.

#### 검증 결과

토큰이 만료된 상태에서 같은 탭이 조회 요청 10건을 동시에 보내는 상황을 모의 테스트로 재현했습니다.
기존에는 각 요청이 새 토큰을 따로 발급받았습니다.
개선 후에는 첫 번째 요청이 발급받은 토큰을 나머지 9건도 함께 사용했습니다.

> 토큰 갱신 요청 **10회 → 1회** · 데이터 조회 **10건 모두 성공**

<br>

---

### 05. 페이지별 코드 분할로 초기 JavaScript 용량 줄이기

#### 배경

랜딩 페이지만 둘러보는 방문자에게는 달력이나 게시판 코드가 당장 필요하지 않습니다.
페이지별로 코드를 나누면 첫 방문에 내려받는 JavaScript 용량이 얼마나 줄어드는지 확인해 보고 싶었습니다.

#### 구현

`React.lazy`와 동적 `import()`로 달력과 게시판 등 여섯 페이지의 코드를 분리해 각 페이지에 처음 들어갈 때 불러오도록 했습니다.

#### 측정 결과

같은 소스에서 여섯 페이지의 로딩 방식만 정적 로딩과 지연 로딩으로 바꿔 각각 `Vite`로 빌드했습니다.
첫 화면에 필요한 JavaScript 파일의 gzip 압축 크기를 합산해 비교했습니다.

> 초기 JavaScript 용량 **57.3% 감소** · 318.7 kB → 136.1 kB

<br>

## ⚙️ 기술 스택

<!-- Simple Icons v15와 기능별 선 아이콘을 사용한 로컬 배지 -->

<table>
  <thead>
    <tr><th width="112">영역</th><th>사용 기술</th></tr>
  </thead>
  <tbody>
    <tr>
      <td>프론트엔드</td>
      <td>
        <img src=".github/readme-images/stack/react.svg" alt="React 18">
        <img src=".github/readme-images/stack/javascript.svg" alt="JavaScript">
        <img src=".github/readme-images/stack/vite.svg" alt="Vite">
        <img src=".github/readme-images/stack/reactrouter.svg" alt="React Router">
        <img src=".github/readme-images/stack/tailwindcss.svg" alt="Tailwind CSS">
      </td>
    </tr>
    <tr>
      <td>상태 관리·UI</td>
      <td>
        <img src=".github/readme-images/stack/zustand.svg" alt="Zustand">
        <img src=".github/readme-images/stack/context.svg" alt="React Context">
        <img src=".github/readme-images/stack/datefns.svg" alt="date-fns">
        <img src=".github/readme-images/stack/recharts.svg" alt="Recharts">
        <img src=".github/readme-images/stack/dndkit.svg" alt="dnd kit">
        <img src=".github/readme-images/stack/mdx.svg" alt="MDXEditor">
      </td>
    </tr>
    <tr>
      <td>백엔드</td>
      <td>
        <img src=".github/readme-images/stack/nodedotjs.svg" alt="Node.js">
        <img src=".github/readme-images/stack/express.svg" alt="Express">
        <img src=".github/readme-images/stack/postgresql.svg" alt="PostgreSQL">
        <img src=".github/readme-images/stack/jsonwebtokens.svg" alt="JWT">
        <img src=".github/readme-images/stack/google.svg" alt="Google">
        <img src=".github/readme-images/stack/kakao.svg" alt="Kakao">
      </td>
    </tr>
    <tr>
      <td>인프라</td>
      <td>
        <img src=".github/readme-images/stack/vercel.svg" alt="Vercel">
        <img src=".github/readme-images/stack/render.svg" alt="Render">
        <img src=".github/readme-images/stack/neon.svg" alt="Neon">
        <img src=".github/readme-images/stack/cloudinary.svg" alt="Cloudinary">
        <img src=".github/readme-images/stack/brevo.svg" alt="Brevo">
      </td>
    </tr>
    <tr>
      <td>테스트·CI</td>
      <td>
        <img src=".github/readme-images/stack/test.svg" alt="node:test">
        <img src=".github/readme-images/stack/pglite.svg" alt="PGlite">
        <img src=".github/readme-images/stack/eslint.svg" alt="ESLint">
        <img src=".github/readme-images/stack/prettier.svg" alt="Prettier">
        <img src=".github/readme-images/stack/githubactions.svg" alt="GitHub Actions">
      </td>
    </tr>
  </tbody>
</table>

<br>

## 🗂️ 시스템 구조

![Vercel의 React 클라이언트와 Render의 Express API가 HTTPS로 통신합니다. API 서버는 Neon PostgreSQL과 외부 서비스에 연결됩니다.](.github/readme-images/structure.png)

- **프론트엔드**는 React로 화면을 구성하고 Zustand로 잔액과 카테고리 상태를 공유합니다. 체험 모드의 기록은 브라우저에 저장합니다.
- **백엔드**는 Express로 REST API를 제공합니다. JWT로 사용자를 확인하고 외부 서비스 호출에 필요한 키를 관리합니다.
- **데이터베이스**는 Neon의 PostgreSQL을 사용합니다. 거래와 잔액처럼 함께 바뀌어야 하는 데이터는 한 트랜잭션에서 처리합니다.

<br>

## 🚀 CI/CD

![main 대상 PR에서 GitHub Actions가 세 검사를 병렬 실행합니다. 검사 통과 후 main에 병합하면 Vercel과 Render가 변경된 서비스를 배포합니다.](.github/readme-images/delivery.png)

- **CI · GitHub Actions**　`main` 대상 PR을 열거나 해당 PR에 커밋을 추가하면 프론트엔드 테스트·빌드, 백엔드 테스트, 코드 품질 검사가 병렬로 실행됩니다. 세 검사를 모두 통과해야 병합할 수 있도록 브랜치 규칙을 설정했습니다.
- **CD · Vercel과 Render**　`main`에 병합한 뒤 Vercel은 프론트엔드를, Render는 `backend/` 변경이 있을 때 API 서버를 자동 배포합니다.
