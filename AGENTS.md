# nhncloud-cli 저장소 지침

`CLAUDE.md`는 이 파일을 가리키는 심볼릭 링크다.
공통 지침은 `AGENTS.md`만 수정하고 링크를 유지한다.

## 저장소 역할

NHN Cloud 서비스를 AWS CLI 방식으로 호출하는 TypeScript 와 Commander.js 기반 통합 CLI다.
이 파일에는 저장소에서 코드를 변경할 때 항상 필요한 규칙만 둔다.
사용자용 명령 설명은 `README.md`와 `skills/nhncloud-cli/`에서 관리한다.

## 단일 소스

- 실제 명령 경로·인수·옵션은 Commander 트리에서 생성하는 `nhncloud commands --json`을 기준으로 삼는다.
- 제품 요구사항과 흐름은 `docs/prd.md`와 `docs/flow.md`에서 관리한다.
- 코드 경계와 디렉터리 책임은 `docs/code-architecture.md`에서 관리한다.
- 자격증명과 설정 스키마는 `docs/data-schema.md`에서 관리한다.
- 직관에 반하는 기술 결정은 `docs/adr/INDEX.md`에서 필요한 ADR만 찾아 읽는다.
- 구현·명령 목록·인증 표를 이 파일에 복제하지 않는다.

## API 근거 확인

- 새 엔드포인트와 요청·응답 구조는 NHN Cloud 공식 문서(<https://docs.nhncloud.com>)로 먼저 확인한다.
- 타입 가드와 요청 본문은 공식 예제 JSON과 일치시킨다.
- 공식 문서로 필드 타입이나 실제 동작을 확정할 수 없으면 실제 호출로 검증하고, 검증 전에는 추측해 구현하지 않는다.
- 새 HTTP 요청은 ADR-002와 ADR-006을, 엔드포인트·OpenStack 인증 변경은 ADR-005·ADR-010·ADR-013을 먼저 확인한다.
- 서비스 고유 인증·응답·안전 규칙은 `docs/adr/INDEX.md`에서 해당 서비스 ADR을 찾아 확인한다.

## 코드 경계와 규칙

- HTTP 클라이언트는 `ky`만 사용한다.
- 서비스 API와 타입은 `src/services/<service>/`, Commander 명령은 `src/commands/<service>/`에 둔다.
- 공통 엔드포인트·응답 봉투·HTTP 오류 처리는 `src/api/`, 자격증명과 profile 해석은 `src/config/`의 기존 경계를 재사용한다.
- 사용자 오류는 `NhnCloudCliError(message, exitCode)`와 `src/utils/exit-codes.ts`의 종료 코드를 사용한다.
- Commander의 필수 옵션 누락은 `EXIT_PARAM_ERROR`로 정규화한다.
  각 명령을 수동 검증으로 바꾸지 않고 `src/commands/commander-errors.ts`에서 명령 트리 전체에 적용한다.
- 데이터는 stdout, 진행 상황·경고·오류는 stderr로 분리한다.
- 파일 export는 API 수집 완료와 파일 형식 완결을 구분한다.
  전체 결과를 최종 경로 교체 실패 때문에 삭제하지 않으며 Log & Crash 세부 정책은 ADR-034를 따른다.
- 자동화 가능한 명령은 대화형 입력을 기다리지 않게 설계한다.
- 위험한 변경은 API 호출 전에 `--yes`를 검증하고, `--json`·`--quiet` 출력과 종료 코드를 결정적으로 유지한다.
- profile 해석 순서는 `docs/data-schema.md`가 소유한다.
- 자격증명은 `~/.nhncloud/credentials.json`, 일반 설정은 `~/.nhncloud/config.json`에 두며 자격증명 파일 권한은 `0600`으로 유지한다.
- 새 의존성을 추가하기보다 기존 유틸리티와 패턴을 우선한다.

## 빌드와 검증

```bash
pnpm install
pnpm run build
pnpm verify:package
pnpm tsc --noEmit
pnpm test
node dist/index.js commands --json
git diff --check
```

worktree에서 `pnpm install`이 esbuild 실행을 차단하면 설치를 반복하지 않는다.
이미 설치된 `node_modules/.bin/tsup`, `tsc`, `vitest`를 직접 실행해 같은 검증을 수행한다.

- 변경 동작을 고정하는 대상 테스트를 먼저 실행하고, 완료 전 타입 검사·전체 테스트·빌드를 실행한다.
- 명령이나 옵션을 바꾸면 생성된 명령 카탈로그와 `README.md`, `skills/nhncloud-cli/references/`를 함께 대조한다.
- 출력 계약을 바꾸면 기본 출력·`--json`·`--quiet`·stdout/stderr·종료 코드를 모두 검증한다.

## 문서와 스킬

- `skills/nhncloud-cli/SKILL.md`는 공개 CLI 사용 흐름의 라우터로 유지하고, 서비스 상세는 `references/*.md`에 둔다.
- `nhncloud skills`를 바꿀 때는 ADR-025와 `docs/flow.md`의 「공개 스킬 수명주기」 절이 정한 보존·거부 규칙을 유지한다.
- `.agents/skills/`는 내부 개발 워크플로우의 단일 원본이며 `.claude/skills` 심볼릭 링크를 유지한다.
- `docs/pitfalls/`는 계획·팀 실행·코드 검토에서 반복해서 발견된 회피 패턴의 단일 원본이다. `INDEX.md`에서 변경 유형에 맞는 항목만 골라 읽는다.
- 새 반복 함정은 `docs/pitfalls/INDEX.md`의 「축적 규칙」을 통과할 때만 남긴다.
- 새 기능은 `plan`으로 설계 문서와 task를 먼저 만든다. 승인된 계획은 `orchestration`으로 worker에 넘기고, worker가 `implementation`으로 구현한다.
- 설계 문서는 task보다 먼저 커밋한다.
- 문서·스킬·외부 공개 프로젝트 설명은 한국어로 작성한다.
- 명령, 경로, 코드 식별자, API 필드, `agent_type`, `$workflow` 같은 기계 계약은 원문을 유지한다.

## PR 리뷰

PR 리뷰는 Codex cloud 리뷰가 한다. Codex 는 스스로 리뷰를 시작하지 않으므로 PR 을 연 뒤 `@codex review` 댓글을 한 번 단다.
리뷰는 등급과 상관없이 모든 지적에 답한다. P0, P1, P2 는 머지 전에 고치고, P3 은 고치거나 고치지 않는 까닭을 스레드에 회신한다.
리뷰 반영 뒤에는 리뷰를 다시 부르지 않는다.

## Code Review Rules

<!-- orch-fragment: code-review begin -->
변경 사항을 검토하고 Codex 배지 P0~P3 에 해당하는 지적을 모두 보고한다. P0·P1·P2 는 머지를 막고 P3 은 개선을 권장한다.

| 등급 | 뜻 |
| --- | --- |
| P0 | 비밀값이 이미 노출되거나 운영 데이터가 넓게 손실되는 등 즉시 조치해야 할 결함 |
| P1 | 주요 흐름이 실패하거나 권한 경계가 깨지거나, 운영 서비스가 중단되거나 되돌릴 수 없는 운영 쓰기가 일어나거나, 공개 저장소에 비공개 운영 정보(호스트, 내부 경로, 계정 이름)가 들어가는 등 영향이 큰 결함 |
| P2 | 특정 조건에서 잘못된 결과가 나오거나 중요한 회귀를 검사가 잡지 못하는 등 머지 전에 고쳐야 할 결함 |
| P3 | 가독성, 유지보수 편의, 선택할 수 있는 개선 제안 |

각 지적에는 파일과 줄 번호, 실패하는 상황, 고칠 방향을 한국어로 쓴다. 개선 제안은 실패 상황 대신 무엇이 나아지는지 적는다.

Codex 배지를 달지 못하는 리뷰어는 지적 첫 줄을 등급 표시로 시작한다. 표시는 `🔴 **P0**`, `🟠 **P1**`, `🟡 **P2**`, `🔵 **P3**` 이다.
<!-- orch-fragment: code-review end -->

### 특히 볼 것

- 근거는 `AGENTS.md` 와 `docs/adr/INDEX.md`, `docs/pitfalls/INDEX.md` 에서 변경 유형에 맞는 파일만 골라 읽는다. 자격증명, 출력, HTTP 와 안전 규칙은 `AGENTS.md` 를 단일 소스로 삼는다.
- 명령 경로와 옵션이 바뀌었으면 Commander 트리, `README.md`, `skills/nhncloud-cli/references/` 가 서로 맞는지 본다.
- 로직: 경계값, 빈 값, 부분 실패, 비동기 오류 전파와 중복 실행
- 타입: `unknown` 응답의 타입 가드, nullable 필드, 근거 없는 단언
- CLI: 인수와 옵션 파싱, 비대화형 분기, stdout 과 stderr, `--json` 과 `--quiet`, 종료 코드
- API: `ky` 사용, 응답 봉투, endpoint 와 인증 헤더, URL 인코딩
- 안전: 위험한 쓰기의 사전 확인, 경로 순회, 비밀값과 사용자 식별 정보 노출. 실제 자격증명이나 사내 식별자가 보이면 파일과 줄, 정보 종류만 적고 값은 옮기지 않는다. 리뷰도 공개된다.
- 구조: `commands` 가 `services`, `api`, `config` 를 조합하고 `services` 는 `commands` 를 참조하지 않는다.
- 테스트: 변경 동작과 실패 경로를 고정하는 회귀 테스트가 있는지 본다.
- 근거 없는 취향, 변경 밖 코드, 포매팅만의 지적은 하지 않는다.

## 공개 저장소 정보 보호

이 저장소와 npm 패키지는 공개된다.
문서, 코드, 테스트 fixture, 오류 예시, 이슈와 PR 본문에 실제 자격증명·사내 식별자·사용자 리소스 ID·실명을 남기지 않는다.

| 실제 값 | 사용할 표기 |
|---|---|
| UAK | `<uak-id>`, `<uak-secret>` |
| Log & Crash 자격증명 | `<appkey>`, `<secret>` |
| Instance 자격증명 | `<tenant-id>`, `<username>`, `<password>` |
| 이메일·비공개 도메인 | `user@example.com`, `example.com` |
| 리소스 식별자 | `<instance-id>`, `<network-uuid>` 등 의미가 드러나는 placeholder |
| 사람 이름 | `홍길동` 같은 가상 이름 |

커밋, 이슈 작성, 릴리스 전에 다음 검사가 종료 코드 0 으로 끝나는지 확인한다.
CI 도 같은 검사를 실행한다.
허용 도메인 목록은 `scripts/check-pii.mjs` 가 소유하므로 고칠 때는 그 파일을 수정한다.

```bash
node scripts/check-pii.mjs
```

내부용 실제 값을 넣어야 한다면 사용자의 명시적 동의가 있어야 한다.
