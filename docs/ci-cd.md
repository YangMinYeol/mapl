# 마플 CI와 운영 배포

## PR 자동 검사

`main` 대상 PR을 열거나 새 커밋을 푸시하면 GitHub Actions가 Ubuntu와 Node.js 24에서 아래 작업을 실행한다.

| 필수 검사 | 실행 내용 |
| --- | --- |
| `frontend-test` | 프런트엔드 테스트와 Vite 빌드 |
| `backend-test` | 백엔드 테스트와 격리 DB 검증 |
| `quality-check` | 저장소 루트에서 ESLint와 Prettier 검사 |

각 작업은 `npm ci`로 해당 폴더의 잠금 파일에 맞춰 의존성을 설치한다. `main`의 Ruleset에 세 검사를 필수로 지정했다.

## 실패와 복구 확인

- `4d5cba4`에서 `quality-check`에 임시 실패 단계를 넣어 실패를 확인했다.
- `e263d80`에서 테스트의 예상값을 일부러 바꿔 `frontend-test`가 실패하는 것을 확인했다.
- `5263259`에서 테스트를 복구한 뒤 세 검사가 모두 통과했다.
- [PR #38 검사 결과](https://github.com/YangMinYeol/mapl/pull/38/checks)에서 커밋별 성공·실패 로그를 볼 수 있다.

## 운영 배포 확인

PR 머지 후 Vercel과 Render의 운영 배포 기록을 각각 열어 브랜치, 커밋 SHA, 배포 결과를 확인한다. 실제 확인 결과를 README에 반영한다. [작업 이슈 #37](https://github.com/YangMinYeol/mapl/issues/37)
