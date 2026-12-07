# ADR Index: nhncloud-cli 기술 결정 기록

ADR-NNN 내용은 `docs/adr/NNN-*.md` 로 찾는다(번호 glob: slug 몰라도 매칭).
아래 목록 링크 또는 번호로 직접 파일을 읽는다.
전체 통독 대신 필요한 ADR 만 읽는다(ADR-018).

예시: `ADR-007` 내용이 필요하면 `docs/adr/007-*.md` glob 으로 파일을 열면 된다.

## ADR 목록

- [ADR-001](001-typescript-commander-tsup.md): TypeScript, Commander.js, tsup
- [ADR-002](002-ky-http-client.md): ky (HTTP 클라이언트)
- [ADR-003](003-profile-credentials-json.md): profile 기반 자격증명: JSON 과 credentials/config 분리
- [ADR-004](004-profile-service-credentials.md): profile 안 서비스별 자격증명 블록
- [ADR-005](005-endpoint-hardcoded-map.md): 엔드포인트 하드코딩 맵 (gov 제외). gov 제외는 ADR-037로 대체
- [ADR-006](006-nhn-response-envelope.md): NHN 공통 응답 봉투 정규화
- [ADR-007](007-deploy-oauth-token-cache.md): 공통 UAK OAuth client_credentials 토큰 교환과 단기 캐시
- [ADR-008](008-deploy-named-target-config.md): deploy 좌표 named target. appkey 위치와 named target은 ADR-033으로 대체
- [ADR-009](009-configure-wizard.md): configure 대화형 마법사, 비대화형 flag, 연결 테스트
- [ADR-010](010-iaas-keystone-token-auth.md): IaaS Keystone 토큰 인증과 region 별 compute endpoint 캐시
- [ADR-011](011-instance-create-boot-volume.md): Instance 발급: boot-from-volume 필수와 POST 축약 응답
- [ADR-012](012-instance-userdata-base64.md): instance create user_data: base64 주입과 65535 인코딩 후 한도
- [ADR-013](013-iaas-multi-service-endpoint.md): IaaS 멀티 서비스 endpoint 해석: image·network·blockstorage catalog host 맵 추가 (정적 맵 유지)
- [ADR-014](014-logncrash-collector-host.md): Log & Crash collector: 검색과 별도 host, appkey-only 인증(secret 불요)
- [ADR-015](015-deploy-binary-transfer.md): deploy 바이너리 전송: ky multipart 업로드와 봉투 우회 파일 스트림 다운로드
- [ADR-016](016-ncr-management-api.md): NCR Management API: 공통 UAK 정적 헤더 인증과 region 별 host (OAuth 교환 불요)
- [ADR-017](017-ncr-images-harbor-rest.md): NCR 이미지/태그 조회: Harbor REST /api/v2.0 우회와 UAK Basic Auth (Docker v2 _catalog 기각)
- [ADR-018](018-harness-docs-directory.md): 하네스 누적 docs 디렉터리 구조: 단일 파일 → 파일 per 항목과 INDEX (ADR·pitfalls)
- [ADR-019](019-nks-container-infra-api.md): NKS API: Keystone 토큰과 container-infra endpoint
- [ADR-020](020-ncs-container-service-api.md): NCS API: Deploy OAuth 토큰 재사용, appkey 경로, region host(kr1/kr3)
- [ADR-021](021-token-cache-credential-fingerprint.md): 토큰 캐시 자격 지문 비교: 자격 변경 시 stale 토큰 무효화와 OAuth 캐시 파일명 정정
- [ADR-022](022-loadbalancer-ipacl-safety.md): Load Balancer IP ACL: 전체 교체·자동 재바인딩·부분 실패 복구
- [ADR-023](023-ncs-workload-time-filter-utc.md): NCS workload logs·events 시간 필터: UTC Z 정규화
- [ADR-024](024-logncrash-search-v3.md): Log & Crash Search v3: 공통 UAK OAuth 인증, 커서 페이지 이동, v3 scroll
- [ADR-025](025-managed-skill-lifecycle.md): 공개 스킬 명시 갱신과 버전·콘텐츠 해시별 관리 저장소
- [ADR-026](026-request-timeout-global-control.md): HTTP 요청 타임아웃 전역 제어: `--request-timeout` 과 deploy 상한 max 규칙
- [ADR-027](027-apigateway-read-api.md): API Gateway 조회 API: 인증 헤더, endpoint, 엔드포인트별 pagination 비대칭
- [ADR-028](028-apigateway-write-api.md): API Gateway 쓰기 API: 플러그인 upsert, 필수 필드 보존, 하위 일괄 적용
- [ADR-029](029-appkey-profile-only.md): appkey 는 profile 로만 지정: 명령 단위 오버라이딩 제거와 서비스별 적용 시점
- [ADR-030](030-logncrash-search-range-adaptive-split.md): Log & Crash 검색 기간 상한은 고정값이 아님: export 적응형 분할과 추정 안내
- [ADR-031](031-apigateway-stage-deploy.md): API Gateway 스테이지 반영과 배포: 비동기 배포 확인, 2단계 롤백, 응답 스키마 불일치 회피
- [ADR-032](032-logncrash-rate-limit.md): Log & Crash 조회 횟수 제한: 봉투 429 판별, 자동 재시도 배제, 부분 결과 보존
- [ADR-033](033-deploy-appkey-and-coordinates.md): deploy 의 appkey 는 자격증명: 좌표에서 분리하고 named target 폐지
- [ADR-034](034-logncrash-export-completed-result-preservation.md): Log & Crash export 완료 결과 보존: 조회 상태와 파일 형식 상태 분리
- [ADR-035](035-required-option-exit-code.md): 필수 옵션 누락을 입력 오류로 정규화: Commander 메시지와 조기 검증 유지
- [ADR-036](036-logncrash-available-token-preflight.md): Log & Crash 조회 토큰 사전 확인과 추정 대기 시간
- [ADR-037](037-gov-profile-endpoints.md): 공공망 profile의 endpoint 선택과 서비스별 조사 표 (OAuth, Deploy, NCR, IaaS, NKS, SKM, RDS for MySQL, Log & Crash, NCS, API Gateway, Pipeline)
- [ADR-038](038-security-group-write-safety.md): 보안그룹 쓰기: 이름 기반 인스턴스 연결과 삭제 안전 확인
- [ADR-039](039-skm-client-auth-and-secret-output.md): Secure Key Manager: IP·MAC 클라이언트 인증과 명시 조회의 비밀값 출력. 쓰기 범위 제외는 ADR-040으로 대체
- [ADR-040](040-skm-write-commands.md): Secure Key Manager 쓰기: 키 저장소 ID 지정, 삭제 예약과 즉시 삭제 분리, 키 저장소 부분 수정
- [ADR-041](041-release-publish-local-ci-verify.md): npm 게시는 로컬에서 사람이 하고 태그 push 워크플로는 검증만 한다
- [ADR-042](042-doctor-offline-default-and-exit-code.md): doctor 는 기본 오프라인, 연결 확인은 `--check-connection`, 진단 결과로 종료 코드를 바꾸지 않는다
- [ADR-043](043-codex-skill-path-shared-repository.md): 공개 스킬을 Claude Code 와 Codex 경로에 함께 연결하고 두 경로를 한 단위로 바꾼다
- [ADR-044](044-http-proxy-global-dispatcher.md): HTTP 프록시는 undici `EnvHttpProxyAgent` 를 전역 dispatcher 로 설치해 모든 요청에 적용한다
- [ADR-045](045-skm-secret-field-patch.md): SKM 기밀 데이터의 필드 하나만 바꾸는 patch 는 미리보기가 기본이고 반영 뒤 다시 조회해 대조한다
- [ADR-046](046-rds-mysql-v3-static-auth.md): RDS for MySQL 의 region 은 명령 옵션으로 받고 응답은 봉투로 판정한다. v3 와 정적 헤더 결정은 ADR-051 로 대체
- [ADR-047](047-rds-mysql-write-preview-and-job-wait.md): RDS for MySQL 쓰기는 미리보기가 기본이고, `--wait` 는 작업 상태를 성공·실패·불확정으로 나눈다
- [ADR-048](048-loadbalancer-listener-write-and-certificate.md): Load Balancer 리스너·L7·풀·헬스 모니터 쓰기는 `--yes` 나 `--dry-run` 을 요구하고, 인증서 업로드는 실패하면 만든 시크릿을 지운다
- [ADR-049](049-dnsplus-appkey-path-and-write-safety.md): DNS Plus 는 앱키를 요청 경로에 넣어 호출하고, 레코드 세트 쓰기는 `--yes` 나 `--dry-run` 을 요구하며 같은 이름이 있으면 멈춘다
- [ADR-050](050-deploy-result-and-history-query.md): Deploy 서버별 결과는 배포 실행 응답으로만 보이고(실패하면 종료 코드 1), 배포 이력은 공개 쿼리와 CLI 필터로 좁힌다
- [ADR-051](051-rds-mysql-v4-uak-token.md): RDS for MySQL 은 API v4.0 과 UAK 토큰으로 호출하고, 응답 본문 없는 쓰기와 파괴적 쓰기를 따로 다룬다
- [ADR-052](052-rds-mysql-instance-lifecycle.md): RDS for MySQL DB 인스턴스 수명주기 명령은 상태를 먼저 확인하고, 응답 본문 없는 쓰기는 오류 뒤 반영을 다시 읽어 확인한다
- [ADR-053](053-rds-mysql-backup-restore.md): RDS for MySQL 백업·복원 명령은 새 DB 인스턴스를 만드는 쓰기로 다루고, 오브젝트 스토리지 비밀번호는 파일·표준 입력으로만 받는다
- [ADR-054](054-rds-mysql-groups-monitoring.md): RDS for MySQL 알림 그룹·사용자 그룹·이벤트 구독의 수정은 현재 값을 읽어 전체를 보내고, 알림이 가지 않는 설정은 경고한다
- [ADR-055](055-privatedns-write-merge-and-protection.md): Private DNS 쓰기는 현재 값을 읽어 병합해 보내고, 시스템 레코드와 레코드가 남은 zone 은 지우지 않는다
