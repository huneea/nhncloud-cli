# User Flow: nhncloud-cli

이 문서는 명령을 나열하지 않고 사용자가 거치는 흐름과 실패 경계를 설명한다.
전체 명령, 인수와 옵션은 `nhncloud --help`와 `nhncloud commands --json`에서 확인한다.

## 공통 실행 흐름

1. 사용자가 명령과 `--profile`을 선택한다.
2. CLI가 인수·옵션을 검증하고 위험한 쓰기라면 확인 조건을 검사한다.
3. profile 우선순위에 따라 자격증명을 읽는다.
4. OAuth, Keystone 또는 서비스 고유 인증으로 client를 만든다.
5. API를 호출하고 서비스 응답을 공통 오류로 정규화한다.
6. 데이터는 stdout, 진행 상황·경고·오류는 stderr로 출력한다.

`--json`은 구조화된 전체 결과를, `--quiet`은 다음 명령에 넘길 핵심 값만 출력한다.
자격증명이나 인수가 잘못되면 외부 요청과 spinner를 시작하기 전에 종료한다.

프록시를 거쳐야 하는 환경은 전역 옵션 `--proxy <url>`이나 `HTTPS_PROXY`·`HTTP_PROXY`를 준다([[adr-044]]).
CLI는 명령 실행 전에 값을 검증하고, 토큰 발급과 연결 확인을 포함한 모든 HTTP 요청에 같은 프록시를 쓴다.

- `--proxy`가 환경변수보다 우선하고, `NO_PROXY`에 맞는 host는 `--proxy`를 줘도 직접 연결한다.
- 값이 `http:`나 `https:` URL이 아니면 자격증명을 읽기 전에 종료 코드 3으로 끝난다. 오류에는 값 대신 옵션이나 환경변수 이름만 나온다.
- 프록시 연결이 실패하면 API 오류(종료 코드 1)로 끝나고, 오류 문구에 연결 실패 원인을 덧붙인다.

## 공통 CLI 입력 오류

필수 옵션 누락은 Commander의 `requiredOption`과 명령 내부의 수동 검증 모두 종료 코드 3으로 끝난다(ADR-035).
Commander가 먼저 발견한 누락은 기존 영문 오류를 stderr에 한 번만 출력하고, 수동 검증은 기존 오류 문구를 유지한다.
두 경우 모두 API를 호출하거나 stdout에 데이터를 출력하지 않는다.

알 수 없는 옵션이나 불필요한 인수 같은 다른 Commander 문법 오류는 종료 코드 1을 유지한다.
도움말과 버전 출력은 종료 코드 0이다.
`--json`과 `--quiet`은 파서 오류를 데이터 출력으로 바꾸지 않는다.

알 수 없는 옵션의 이름이 그 명령의 위치 인수를 가리키면, Commander 오류 줄 뒤에 안내 두 줄을 stderr에 덧붙인다.
첫 줄은 그 값을 어느 위치 인수로 넘기는지, 둘째 줄은 Commander가 만든 그 명령의 사용법이다.
명령마다 문구를 두지 않고 Commander에 등록된 인수 이름과 명령 경로로 만든다.

```text
$ nhncloud instance get --instance-id <instance-id>
error: unknown option '--instance-id'
안내: --instance-id 는 옵션이 아닙니다. 위치 인수 <id> 로 전달하세요.
사용법: nhncloud instance get [options] <id>
```

옵션 이름이 위치 인수를 가리킨다고 보는 경우는 셋이다.
비교 전에 `--`와 `=값`을 떼고, camelCase로 선언한 인수 이름(`volumeId`)은 kebab-case(`volume-id`)로 바꾼다.

| 판정 | 예 |
|---|---|
| 인수 이름과 같다 | `instance volume detach`의 `--volume-id`와 `<volumeId>` |
| 인수 이름이 `<옵션 이름>-`으로 시작하고 그런 인수가 하나뿐이다 | `instance security-group add`의 `--instance`와 `<instance-id>` |
| 옵션 이름이 `<명령 경로의 한 단계 이름>-<인수 이름>`이다 | `instance get`의 `--instance-id`와 `<id>` |

첫 판정에 맞는 인수가 있으면 그것을 안내한다.
없으면 둘째와 셋째 판정에 맞는 인수를 모으고, 정확히 하나일 때만 안내한다.
셋째 판정은 그 명령의 다른 인수 이름과 같은 단계를 쓰지 않는다. `ncs template version get <id> <version>` 의 `--version-id` 가 템플릿 ID 를 가리키지 않게 하기 위해서다.
어느 판정에도 맞지 않거나 후보가 둘 이상이면 Commander 오류 줄만 남긴다.
짧은 옵션(`-x`)과 옵션 이름 오타는 다루지 않는다.
오타는 Commander가 `(Did you mean ...)`으로 이미 제안한다.
Commander가 비슷한 옵션을 제안했으면 판정이 맞아도 안내를 붙이지 않는다.
`instance volume attach <id> --volume <volumeId>`에 `--volume-id`를 더하면 셋째 판정이 `<id>`를 가리키지만, 실제 의도는 제안된 `--volume`이다.
필수 옵션이 빠진 호출은 Commander가 필수 옵션 누락을 먼저 보고하므로 안내가 붙지 않는다.

안내는 종료 코드와 stdout을 바꾸지 않는다.
`--json`이나 `--quiet`을 함께 줘도 안내는 stderr에 나간다.
알 수 없는 옵션을 위치 인수로 해석해 명령을 실행하지도 않는다.
틀린 호출이 성공하면 호출자가 무엇이 틀렸는지 알 수 없고, 이름이 겹치지 않는 값이 엉뚱한 인수로 들어갈 수 있기 때문이다.

## 최초 설정

`nhncloud configure`는 대화형 입력과 CI용 flag 입력을 모두 지원한다.

- profile을 정하고 공통 UAK와 필요한 서비스 블록만 저장한다.
- 비대화형 flag가 하나라도 있으면 prompt를 열지 않는다.
- 기본 동작은 이번에 입력한 자격증명을 확인한다. `--no-verify`를 주면 연결 테스트를 생략한다.
- 새 profile은 `--environment private|gov`로 망을 정한다. 옵션 없이 대화형으로 만들면 「공공망(gov) profile 인가요?」를 한 번 묻는다(기본 일반망). `--environment`만으로는 비대화형이 되지 않는다.
- 기존 profile은 저장된 망을 쓴다. 다른 망을 주면 연결 테스트와 저장 전에 종료 코드 3으로 끝난다([[adr-037]]).
- 연결 테스트는 정한 망 주소로만 보내고, 공공망 profile이면 `environment: "gov"`를 함께 저장한다.
- 자격증명은 `credentials.json`, 기본 profile 같은 일반 설정은 `config.json`에 둔다.

설정 후 `nhncloud doctor`로 파일 상태와 권한, profile과 공개 스킬 상태를 진단할 수 있다.
자격증명과 설정 파일의 필드는 [data-schema.md](data-schema.md)를 따른다.

## 설정 진단

`doctor`는 기본으로 외부 API를 호출하지 않는다.
`--check-connection`을 줄 때만 대상 profile 하나의 연결을 확인한다([[adr-042]]).
텍스트, `--json`, `--quiet`는 같은 진단 결과를 다른 모양으로 낸다.
`--json` 필드와 상태 값은 [공개 스킬 common reference](../skills/nhncloud-cli/references/common.md#설정-진단)의 「설정 진단」 절이 소유한다.

```mermaid
flowchart TD
  start([nhncloud doctor]) --> files[credentials.json, config.json 읽기]
  files -->|없음| missing[state: missing]
  files -->|JSON 아님, 형식 오류| invalid[state: invalid + 고정 reason]
  files -->|읽기 권한 없음| unreadable[state: unreadable + 오류 코드]
  files -->|정상| ok[state: ok, profile 목록, 권한]
  missing & invalid & unreadable & ok --> resolve[profile 해석]
  resolve --> skill[에이전트 경로별 공개 스킬 상태 판정]
  skill -->|그 경로의 판정 실패| skillerr[그 에이전트만 status: error]
  skill --> flag{--check-connection}
  skillerr --> flag
  flag -->|없음| report[connection.checked: false]
  flag -->|있음| usable{자격증명 ok, profile 있음, environment 올바름}
  usable -->|아니오| unavailable[모든 대상 skipped: profile-unavailable]
  usable -->|gov| gov[모든 대상 skipped: gov-unsupported]
  usable -->|일반망| probe[대상별 순차 확인]
  probe -->|블록 없음| nc[skipped: not-configured]
  probe -->|appkey만 있고 UAK 없음| um[skipped: uak-missing]
  probe -->|UAK 확인이 ok 아님, OAuth 대상| uf[skipped: uak-failed]
  probe -->|성공| pass[ok]
  probe -->|인증 실패| auth[failed: auth]
  probe -->|네트워크, API 오류| err[failed: error + exitCode]
  report & unavailable & gov & nc & um & uf & pass & auth & err --> out[stdout 에 보고서 출력, 종료 코드 0]
```

- 진단 대상 파일이 없거나 손상돼도 보고서는 나온다. 자격증명이 없는 빈 HOME 에서도 `doctor --json`은 온전한 JSON 을 낸다.
- 연결 확인은 `configure`의 연결 테스트 함수를 그대로 쓰고 토큰 캐시를 읽거나 쓰지 않는다.
- 연결 확인 대상은 `userAccessKey`, `iaas`, `logncrash`, `ncr`, `ncs` 순서로 하나씩 확인한다. 한 대상의 실패는 다음 대상 확인을 막지 않는다. 다만 `userAccessKey` 확인이 `ok`가 아니면 같은 UAK 로 OAuth 토큰을 받는 `logncrash`, `ncs`는 `uak-failed`로 건너뛰어 같은 실패를 반복 대기하지 않는다.
- 해석한 profile 에 자격증명 블록이 하나도 없으면 `ready`는 `false`다.
- 보고서를 냈으면 종료 코드는 0이다. 알 수 없는 옵션 같은 입력 오류만 기존 종료 코드 규칙을 따른다.
- 진단 결과는 stdout 에 쓴다. 자격증명의 비밀값과 appkey 는 어떤 출력에도 넣지 않는다.

## 명령 탐색

사람은 단계별 help로 범위를 줄여 가며 찾는다.

```bash
nhncloud --help
nhncloud instance --help
nhncloud instance create --help
```

에이전트와 스크립트는 `nhncloud commands --json`에서 경로, 인수와 옵션 메타데이터를 읽는다.
이 명령은 외부 API와 자격증명을 사용하지 않는다.

## 서비스별 시작점

| 영역 | 일반 흐름 | 상세 사용자 가이드 |
|---|---|---|
| Log & Crash | 조회 토큰 확인, 검색, 대량 export, 로그 전송 | [logncrash.md](../skills/nhncloud-cli/references/logncrash.md) |
| Deploy | 좌표 탐색, 배포 실행과 서버별 결과, 배포 이력 필터, 바이너리 전송 | [deploy.md](../skills/nhncloud-cli/references/deploy.md) |
| Instance·Network·Volume·Floating IP | 리소스 탐색 뒤 조회·생성·변경 | [iaas.md](../skills/nhncloud-cli/references/iaas.md) |
| Load Balancer | 대상 탐색, IP ACL 변경과 부분 실패 복구, 인증서 업로드부터 HTTPS 리스너와 Host 규칙까지 | [loadbalancer.md](../skills/nhncloud-cli/references/loadbalancer.md) |
| Private DNS | zone 탐색 뒤 레코드 세트 조회·생성·수정·삭제, zone 생성·VPC 연결 변경·삭제 | [privatedns.md](../skills/nhncloud-cli/references/privatedns.md) |
| NCR | registry 조회, Docker 로그인, image와 tag 탐색 | [ncr.md](../skills/nhncloud-cli/references/ncr.md) |
| NKS | 지원 버전과 리소스를 조회한 뒤 변경 | [nks.md](../skills/nhncloud-cli/references/nks.md) |
| NCS | template을 기준으로 workload를 만들고 관찰 | [ncs.md](../skills/nhncloud-cli/references/ncs.md) |
| API Gateway | service·stage·resource 탐색 뒤 설정·배포 | [apigateway.md](../skills/nhncloud-cli/references/apigateway.md) |
| Secure Key Manager | 키 저장소와 키 탐색 뒤 기밀 데이터 조회, 암복호화, 서명과 검증 | [skm.md](../skills/nhncloud-cli/references/skm.md) |
| RDS for MySQL | DB 인스턴스 탐색·수명주기(생성, 재시작, 삭제 등) 뒤 스키마·사용자·파라미터 그룹·바이너리 로그·스토리지·고가용성 조회와 변경, 백업·복원·인증서·로그 파일, 보안 그룹·알림·모니터링·이벤트 | [rds-mysql.md](../skills/nhncloud-cli/references/rds-mysql.md) |
| DNS Plus | 존 탐색 뒤 레코드 세트 조회·생성·삭제 | [dnsplus.md](../skills/nhncloud-cli/references/dnsplus.md) |
| Pipeline | 이름으로 수동 실행하고 실행 ID 를 받는다 | [pipeline.md](../skills/nhncloud-cli/references/pipeline.md) |

## 조회와 페이지 이동

조회 명령은 가능한 한 table을 기본으로 하고 JSON과 quiet 출력을 함께 제공한다.
목록 API의 cursor나 paging은 응답에 존재할 때만 다음 요청에 사용한다.
빈 결과는 성공이며 데이터 출력으로 표현한다.

Log & Crash 검색은 상대시간과 절대시간을 UTC 범위로 정규화한다.
검색과 export는 각 검색 요청 직전에 조회 토큰 잔량을 확인한다.
잔량이 0 이하면 검색 요청을 보내지 않고 API 오류로 끝내며, 관측한 회복 속도로 양수가 될 때까지의 추정 대기 시간을 안내한다.
잔량 조회가 실패해도 검색 요청을 보내지 않고 원래 오류를 전달한다.
양수 잔량은 다음 요청의 비용까지 충분하다는 보장이 아니며, 동시 소비로 실제 요청이 429를 반환할 수 있다.
CLI는 자동으로 기다리거나 다시 시도하지 않고, export가 중간에 멈추면 받은 결과를 보존한다(ADR-032, ADR-036).
대량 export는 API 제한에 맞게 기간과 페이지를 나누며, 실패한 다음 요청을 성공으로 숨기지 않는다.
조회 중 실패한 결과는 `.partial`, 조회를 마쳤지만 JSON 배열을 닫지 못한 결과는 `.unfinalized`, 형식까지 완성했지만 최종 경로로 교체하지 못한 결과는 `.complete`로 보존한다.
복구 파일은 실행별 고유 경로를 쓰며 뒤의 성공 실행이 자동으로 삭제하지 않는다(ADR-032, ADR-034).
NCS logs와 events도 같은 시간 해석 유틸리티를 재사용한다.

## 쓰기 명령의 공통 흐름

1. 리소스 ID와 입력 파일을 로컬에서 검증한다.
2. 위험한 변경은 API 호출 전에 `--yes` 또는 명시적 확인을 요구한다.
3. API가 비동기 작업을 반환하면 기본 동작과 `--wait`의 차이를 help에 드러낸다.
4. 여러 하위 작업 중 일부만 실패하면 성공·실패 대상을 구조화해 반환한다.
5. 재실행 시 중복 생성이나 상태 역전을 일으킬 수 있는지 오류에 설명한다.

복잡한 NKS·NCS·API Gateway payload는 JSON 파일을 사용한다.
파일 크기, JSON 형태와 경로 안전성을 확인한 뒤 요청한다.

## IaaS 흐름

IaaS 서비스는 profile의 Keystone 자격증명과 region을 해석하고 토큰과 endpoint를 공유한다.
탐색은 목록에서 이름과 UUID를 확인한 뒤 상세 조회나 쓰기로 진행한다.

- Instance 생성은 비동기가 기본이며 `--wait`를 주면 ACTIVE와 주소 확인까지 기다린다.
- delete, 전원 제어와 resize는 대상 확인을 먼저 수행한다.
- Network, Floating IP, Volume과 Load Balancer는 같은 Keystone 토큰을 재사용하되 서로 다른 endpoint 경계를 쓴다.
- Load Balancer IP ACL 대상 변경은 기존 binding을 보존해 재바인딩하고, 부분 실패를 숨기지 않는다.
- Load Balancer 리스너, 풀, 멤버, 헬스 모니터, L7 정책과 규칙의 생성과 삭제는 `--yes` 나 `--dry-run` 이 없으면 API 요청 전에 종료 코드 3으로 끝난다(ADR-048).
  `--dry-run` 은 이름 해석 조회만 하고 보낼 method, 경로, 본문을 출력한다.
  쓰기 사이에 Load Balancer 가 `PENDING_UPDATE` 면 API 가 거절하므로, 연속 쓰기는 `loadbalancer get` 으로 `ACTIVE` 를 확인하며 진행한다.
- Load Balancer 인증서 업로드는 PEM 파일로 key-manager 시크릿을 만들고 certificate 컨테이너로 묶는다.
  서버가 거절해 실패하면 이번 실행이 만든 시크릿을 지운다. 시간 초과처럼 결과를 모르는 실패는 남았을 수 있는 시크릿과 컨테이너를 알린다.
  시크릿 payload 는 어떤 출력에도 내지 않는다(ADR-048).
- 보안그룹은 이름이나 UUID로 지정한다. UUID가 일치하면 그 그룹을 쓰고, 이름이 없거나 중복되면 후보 UUID와 함께 입력 오류로 끝난다.
- 보안그룹 연결 포트 조회는 연결 API 결과에 Compute 인스턴스 목록의 이름을 붙인다.
  `device_owner`가 `compute:`로 시작하는 포트만 대상이다.
  인스턴스 목록 조회가 실패하면 이름 칸을 비우고 stderr에 경고를 남기며, 연결 정보는 그대로 출력하고 성공으로 끝난다.
  `--quiet`은 다음 명령에 넘길 인스턴스 UUID를 중복 없이 출력한다.
- 보안그룹 삭제, 규칙 삭제와 인스턴스 연결 변경은 `--yes`가 없으면 API 요청 전에 종료 코드 3으로 끝난다(ADR-038).
  그룹 삭제는 연결된 포트가 있으면 거부하고, 다른 그룹 규칙의 원격 그룹 참조는 stderr 경고로 남긴 뒤 진행한다.
- 인스턴스 연결 변경은 같은 이름의 그룹이 둘 이상이면 요청 전에 거부한다. 이미 연결된 그룹 추가는 요청 없이 성공하고, 연결되지 않은 그룹 해제는 입력 오류다.
  요청 뒤 연결 조회로 결과를 확인하고, 반영되지 않았으면 stderr에 경고를 남긴다.
- 규칙 생성은 방향, 프로토콜과 포트 조합, IPv4 CIDR, CIDR과 원격 그룹의 동시 지정을 요청 전에 검증한다.
  규칙 수정 API가 없어 교체는 새 규칙 생성과 옛 규칙 삭제를 차례로 실행하며 원자적이지 않다.

## 서비스 고유 흐름

### Deploy와 OAuth 서비스

공통 UAK를 OAuth access token으로 교환하고 profile의 서비스 appkey를 경로에 사용한다.
배포 좌표는 명령 옵션으로 받으며 profile에 저장하지 않는다.
동기 배포 실행은 서버별 결과를 출력한 뒤 실패면 종료 코드 1로 끝난다. 배포 한 건의 서버별 결과를 나중에 조회하는 공개 API는 없다(ADR-050).
같은 계정 토큰 캐시를 공유하는 서비스 목록은 [data-schema.md](data-schema.md)의 「토큰 캐시」 절을 따른다.
서비스별 헤더와 응답 봉투는 client가 책임진다.

### NCR

Management API는 공통 UAK 정적 헤더와 profile의 NCR appkey를 쓴다.
image와 tag 조회는 registry 응답의 host를 검증한 뒤 Harbor REST에 UAK Basic Auth로 접근한다.
관리 API와 data plane 응답을 같은 봉투로 가정하지 않는다.
Docker 로그인은 주소의 호스트가 프로필의 망과 일치하는지 검사한 뒤 UAK Secret을 Docker 표준 입력에 전달한다.
주소를 생략하면 Management API에서 로그인할 호스트를 찾는다.

### API Gateway 배포

설정 변경 뒤 resource를 stage에 반영하고 새 배포를 만든다.
배포 생성 응답만으로 완료를 단정하지 않고 배포 상태를 조회한다.
rollback도 새 상태 전이를 만들 수 있으므로 완료와 실패를 같은 방식으로 확인한다.

### Secure Key Manager

공통 UAK를 OAuth access token으로 교환하고 profile의 `skm.appkey`를 경로에 쓴다. 망은 profile `environment`로 고른다.
`skm keystore list`와 `skm key list`로 키 저장소 ID와 키 ID를 찾은 뒤, 저장된 키를 쓰는 명령(기밀 데이터 조회, 암복호화, 서명과 검증, 키 원문 조회)에 키 ID를 넘긴다.
키 목록은 응답에 전체 개수가 없어, 받은 개수가 요청한 페이지 크기보다 적을 때까지 다음 페이지를 요청해 모은다.

저장된 키를 쓰는 명령은 키 저장소의 클라이언트 인증을 통과해야 한다.

- IPv4 인증은 서버가 본 요청 출발지 IP로 판정하므로 CLI가 따로 보내는 값이 없다.
- MAC 인증은 `--mac-address`로 준 콜론 구분 값을 소문자로 바꿔 헤더로 보낸다. 형식이 틀리면 자격증명을 읽기 전에 종료 코드 3으로 끝난다.
- 인증서 인증만 켠 키 저장소는 지원하지 않는다. 인증 실패는 서버의 `resultMessage`를 담은 API 오류로 끝난다.
- `skm confirm`은 서버가 본 클라이언트 IP, MAC 헤더와 인증서 사용 여부를 보여 준다. 인증 실패 원인을 찾을 때 먼저 실행한다.

암호화·서명할 데이터는 `--plaintext`, `--file`, 표준 입력 순으로 읽고 받은 바이트를 그대로 보낸다. 끝 줄바꿈과 앞의 UTF-8 BOM도 지우지 않는다.
암호문과 서명값은 base64 문자열이라 앞뒤 공백을 지운다.
입력 크기 한도(암호화 32KB, 일반 서명 245바이트, 표준 스킴 서명 64KB)는 자격증명을 읽기 전에 검사한다.

비밀값을 받으려고 부른 명령(기밀 데이터 조회, 복호화, 키 원문 조회, local key 생성)은 값을 숨기지 않는다. `--quiet`은 원문 뒤에 줄바꿈 하나를 붙이고, `--json`은 응답 그대로, 사람이 읽는 기본 출력은 제어 문자만 `?`로 바꾼 값을 출력한다.
인증서 인증 정보 조회는 모든 출력 형식에서 `password`를 `***`로 가린다([[adr-039]]).
서명 검증 결과가 `false`면 결과를 stdout에 출력하고 stderr에 실패를 알린 뒤 종료 코드 1로 끝난다.

#### Secure Key Manager 쓰기

키 저장소를 만들고(`skm keystore create`), 인증 정보를 등록하고(`skm keystore auth add`), 키를 만드는(`skm key create`) 순서로 쓴다([[adr-040]]).

- 키 생성과 인증 정보 명령은 `<keystore-id>`를 받는다. CLI가 키 저장소 상세 조회로 이름을 얻어 요청에 넣는다. 조회가 실패하면 쓰기 요청을 보내지 않는다.
- 기밀 데이터 값과 인증서 비밀번호는 `--value`·`--password`, 파일, 표준 입력 순으로 읽는다. 셸 기록에 남지 않게 파일이나 표준 입력을 권장한다. 기밀 데이터 값은 받은 그대로 보내고, 인증서 비밀번호만 끝의 줄바꿈 하나(`\n` 또는 `\r\n`)를 지운다. 기밀 데이터 수정 응답의 값은 출력하지 않는다.
- 키 저장소 수정은 현재 값을 읽어 주지 않은 항목을 채운 뒤 전체를 보낸다. 조회 응답에 `authMode`가 없어 `--auth-mode`는 필수다. `--description`에 빈 값을 주면 현재 설명을 유지하므로 설명을 지우는 경로는 없다. 인증 사용 여부가 모두 꺼지는 요청은 API 호출 전에 거부한다.
- 대칭키·비대칭키 생성은 자동 회전 주기 0을 보낸다.
- 삭제는 두 단계다. `delete`는 7일 뒤 삭제를 예약하고, `purge`는 예약된 대상만 즉시 지운다. 키 저장소 `delete`는 비활성화다.
  모든 삭제 명령은 `--yes`가 없으면 자격증명을 읽기 전에 종료 코드 3으로 끝난다.
- 인증 정보를 지우거나 키 저장소의 인증 설정을 바꾸면 이 CLI를 실행한 위치가 키를 쓰지 못하게 될 수 있다. 바꾸기 전에 `skm confirm`으로 현재 클라이언트 IP·MAC을 확인한다.
- 쓰기 요청이 실패하면 서버의 `resultMessage`를 담은 오류로 끝나고 재시도하지 않는다. 생성 명령을 다시 실행하면 같은 이름의 리소스를 다시 만들려고 하며 결과는 서버 규칙을 따른다.

#### 기밀 데이터 필드 수정

값이 JSON 객체인 기밀 데이터는 필드 하나를 `skm secret get <key-id> --field <name>`으로 읽고 `skm secret patch <key-id> <field>`로 바꾼다([[adr-045]]).
`get --field`는 문자열 필드면 원문을, 다른 타입이면 JSON 표기를 출력한다. 필드가 없거나 값이 JSON 객체가 아니면 종료 코드 3으로 끝난다.

```mermaid
flowchart TD
  A[patch 인수 검증과 새 값 읽기] -->|옵션 충돌, 빈 입력| E3[종료 코드 3, 요청 없음]
  A --> B[현재 값 조회]
  B -->|조회 실패, 삭제 예약된 키| E1[API 오류]
  B --> C{JSON 객체이고 다시 써도 값이 같은가}
  C -->|아니다| E3b[종료 코드 3, 쓰기 없음]
  C --> D{동작 판정}
  D -->|필드가 있고 값이 다른데 --replace 없음| E3c[종료 코드 3, 쓰기 없음]
  D -->|added, replaced, deleted, unchanged| F{--yes 이고 unchanged 가 아닌가}
  F -->|아니다| P[미리보기 결과 출력, 종료 코드 0]
  F -->|그렇다| G[전체 값 PUT]
  G -->|실패| E1b[원래 종료 코드, 반영 여부는 미리보기로 확인 안내]
  G --> H[다시 조회]
  H -->|실패| V0[결과 출력, 검증 못함 안내, 종료 코드 1]
  H --> I{필드 해시와 다른 필드가 기대와 같은가}
  I -->|같다| OK[결과 출력, 종료 코드 0]
  I -->|다르다| V1[결과 출력, 덮어쓰기나 승인 대기 안내, 종료 코드 1]
```

- 새 값은 `--file`이나 표준 입력으로만 받는다. `--delete`는 새 값을 받지 않으며 `--file`·`--replace`와 함께 쓸 수 없다.
- 기본은 미리보기라 `--yes`가 없으면 쓰지 않는다. 동작이 `unchanged`면 `--yes`를 줘도 요청하지 않는다. 지울 필드가 없으면 `unchanged`다.
- 출력에는 값과 해시가 없다. `--json`은 `keyId`, `field`, `action`, `applied`, `fieldVerified`, `othersVerified`를, `--quiet`은 `action`만 낸다. 반영하지 않았거나 다시 조회하지 못했으면 두 대조 값은 `null`이다.
- 쓰기 요청이 실패하면 반영 여부를 알 수 없는 경우가 있다. 같은 명령을 `--yes` 없이 다시 실행해 `unchanged`인지 확인한다. 같은 값이면 다시 실행해도 쓰지 않는다.
- 같은 키를 동시에 고치면 나중에 쓴 쪽이 앞의 변경을 덮어쓴다. 다시 조회한 값이 기대와 다르면 종료 코드 1로 알리지만 덮어쓴 값은 되돌리지 못한다.

### RDS for MySQL

profile 공통 UAK 토큰을 `X-NHN-AUTHORIZATION: Bearer` 헤더로, `rds-mysql.appkey`를 `X-TC-APP-KEY` 헤더로 보낸다. 망은 profile `environment`로, region은 `--region`(기본 `kr1`)으로 고른다([[adr-046]], [[adr-051]]).
일반망은 `kr1`, `kr2`, `jp1`, 공공망은 `kr1`만 받는다. 다른 region은 자격증명을 읽은 뒤, API 호출 전에 종료 코드 3으로 끝난다.
`rds-mysql instance list`로 DB 인스턴스 ID를 찾고, `schema list`와 `user list`에 넘긴다. `user list`의 `dbUserId`를 `user update`와 `user delete`에 넘긴다.
ID 인수(`<db-instance-id>`, `<db-user-id>`, `<job-id>`)는 UUID만 받고 이름은 해석하지 않는다. 같은 이름의 사용자가 host마다 있을 수 있기 때문이다. 형식이 틀리면 자격증명을 읽기 전에 종료 코드 3으로 끝난다.
DB 인스턴스 목록과 스키마·사용자 목록에는 페이지가 없어 한 번의 응답을 그대로 출력한다. `parameter-group list`와 `backup list`는 `--page`, `--size`를 받고, 전체 개수가 더 많으면 stderr에 안내한다. 빈 목록도 성공이다.

관리 명령은 대상별 그룹이다. 파라미터 그룹은 `parameter-group list`, `get`, `create`, `copy`, `set-parameters`, `reset`, `delete`이다. DB 인스턴스는 `instance set-parameter-group`, `rebuild`, `create`, `replicate`, `modify`, `start`, `stop`, `restart`, `promote`, `delete`, `enable-deletion-protection`, `disable-deletion-protection`, `enable-public-access`, `disable-public-access`이고, 조회는 `instance network`, `instance maintenances`다. `create`에 넣을 ID는 `flavor list`, `db-version list`, `storage types`, `subnet list`, `availability-zone list`, `project regions`, `project members`로 찾는다. 그 밖에 `binlog list`, `binlog purge`, `storage get`, `storage expand`, `backup-info get`, `backup list`, `ha get`, `ha pause`, `ha resume`, `ha repair`, `ha split`이 있다. 백업은 `backup get`, `create`, `delete`, `export`, `restore`와 `backup-info update`, 복원은 `restore info`, `point-in-time`, `from-object-storage`, 그 밖에 `certificate list`·`export`, `log-file list`·`get`·`export`가 있다([[adr-053]]). 알림과 모니터링은 `db-security-group`(`list`, `get`, `create`, `update`, `delete`, `rule create`·`update`·`delete`), `user-group`, `notification-group`, `event-subscription`(각 `list`, `create`, `update`, `delete`, 사용자 그룹과 알림 그룹은 `get`도), `metric list`·`statistics`, `event list`·`codes`가 있다([[adr-054]]). 정확한 이름과 옵션은 `nhncloud commands --json`이 소유한다.

#### RDS for MySQL 쓰기

모든 쓰기 명령(`schema create`, `user create`·`update`·`delete`, `parameter-group create`·`copy`·`set-parameters`·`reset`·`delete`, `instance set-parameter-group`·`rebuild`·`create`·`replicate`·`modify`·`start`·`stop`·`restart`·`promote`·`delete`·`enable-deletion-protection`·`disable-deletion-protection`·`enable-public-access`·`disable-public-access`, `binlog purge`, `storage expand`, `ha pause`·`resume`·`repair`·`split`, `backup create`·`delete`·`export`·`restore`, `backup-info update`, `restore point-in-time`·`from-object-storage`, `certificate export`, `log-file export`, `db-security-group create`·`update`·`delete`·`rule create`·`rule update`·`rule delete`, `user-group create`·`update`·`delete`, `notification-group create`·`update`·`delete`, `event-subscription create`·`update`·`delete`)은 같은 흐름을 따른다([[adr-047]], [[adr-051]], [[adr-054]]).

```mermaid
flowchart TD
  A[인수 검증, 비밀번호 읽기] -->|형식 오류, 빈 비밀번호| E3[종료 코드 3, 요청 없음]
  A --> B[profile, appkey, UAK, region host 해석]
  B -->|설정 없음| E4[종료 코드 4]
  B -->|지원하지 않는 region| E3r[종료 코드 3, 요청 없음]
  B --> C[DB 인스턴스 상세 조회]
  C -->|조회 실패| E1[API 오류]
  C -->|--auth-plugin, --tls 를 줬는데 인증 플러그인 미지원| E3p[종료 코드 3, 쓰기 없음]
  C -->|progressStatus 가 NONE 이 아님| W[stderr 경고 후 계속]
  C --> D[스키마 또는 사용자 목록 조회와 사전 검사]
  W --> D
  D -->|이미 있음, 같은 사용자 DELETING, dbUserId 없음, 대상 사용자가 STABLE 아님| E3b[종료 코드 3, 쓰기 없음]
  D -->|권한이 이미 같음| U[unchanged 출력, 종료 코드 0, 쓰기 없음]
  D --> F{--yes 인가}
  F -->|아니다| P[미리보기 출력, 종료 코드 0]
  F -->|그렇다| G[쓰기 요청]
  G -->|5xx 가 아닌 응답의 봉투 실패| K[서버 메시지로 종료, 재실행 안내 없음]
  G -->|HTTP 5xx, 시간 초과, 연결 오류, 응답 형식 오류| X[접수 여부 불명 안내, 종료 코드 1]
  G -->|jobId| H{--wait 인가}
  H -->|아니다| R[jobId 출력, 종료 코드 0]
  H -->|그렇다| J[작업 상태를 3초 간격으로 조회]
  J -->|COMPLETED| OK[결과 출력, 종료 코드 0]
  J -->|실패 상태| FAIL[결과 출력, 원인 확인 뒤 재실행 안내, 종료 코드 1]
  J -->|COMPLETED_WITH_ERROR, DELETED, 상한 초과, 조회 실패| UNK[결과 출력, 재실행 금지와 job get 안내, 종료 코드 1]
```

- 스키마 이름, 사용자 이름, host의 형식은 자격증명을 읽기 전에 검사하고 틀리면 종료 코드 3이다. 규칙은 공식 문서의 제약을 따르며 사용자 안내는 [rds-mysql.md](../skills/nhncloud-cli/references/rds-mysql.md)가 소유한다. MySQL 예약어인지는 서버가 판정한다.
- 미리보기와 반영은 같은 사전 검사를 한다. 같은 이름의 스키마나 같은 `이름@host` 사용자가 있으면 종료 코드 3이다. host는 대소문자를 구분하지 않고 비교하고, 사용자 이름은 정확히 일치할 때만 같다고 본다. 결과를 모르는 실패 뒤 같은 명령을 다시 실행하면 이 검사가 중복 생성을 막는다.
- 사용자 사전 검사는 `dbUserStatus`를 본다. `user create`는 `DELETED` 사용자를 중복으로 보지 않고, 같은 사용자가 `DELETING`이면 종료 코드 3이다. `user update`와 `user delete`는 대상이 `STABLE`이 아니면 종료 코드 3이다. 권한이 같아도 `STABLE`이 아니면 `unchanged`가 아니라 종료 코드 3이다.
- `--auth-plugin`이나 `--tls`를 주었는데 인스턴스 상세의 `supportAuthenticationPlugin`이 `false`면 종료 코드 3이다.
- `user create`의 비밀번호는 `--password-file`이나 표준 입력으로만 받는다. 끝의 줄바꿈 하나(`\n`이나 `\r\n`)를 지우고 4자 이상 256자 이하인지 본다. 앞에 BOM(U+FEFF)이 있으면 비밀번호에 섞지 않고 종료 코드 3으로 끝난다. 터미널에서 입력 없이 실행하면 대화형으로 묻지 않고 종료 코드 3으로 끝난다. 비밀번호는 미리보기, 결과, 오류 어디에도 나오지 않는다.
- `user update`는 `--authority`만 바꾼다. 목록에서 읽은 현재 TLS 옵션을 함께 보내고, 인증 플러그인과 비밀번호는 보내지 않는다. 인스턴스가 인증 플러그인을 지원하지 않으면(`supportAuthenticationPlugin: false`) TLS 옵션도 보내지 않는다. 인증 플러그인은 비밀번호를 바꿀 때만 바뀌므로 콘솔에서 바꾼다. 현재 권한이 `CUSTOM`이면 바꾼 뒤 다시 `CUSTOM`으로 돌릴 수 없다고 stderr에 경고한다.
- 권한(`read`, `crud`, `ddl`, `all`)은 인스턴스의 모든 스키마에 적용된다. 스키마 하나로 좁히려면 DB에 접속해 `GRANT ... ON <schema>.*`를 직접 실행해야 하고, 그 권한은 콘솔에 `CUSTOM`으로 보일 수 있다.
- `--quiet`은 요청했을 때 `jobId`만 출력한다. 미리보기와 `unchanged`는 stdout에 아무것도 내지 않는다.
- `--wait` 없이 요청한 작업은 `rds-mysql job get <job-id>`로 상태를 확인한다. `--timeout`은 `--wait`와 함께만 쓴다.
- `parameter-group copy`·`set-parameters`·`reset`과 `binlog purge`는 응답에 작업이 없다. `--wait`와 `--timeout`이 없고, 요청이 접수되면 반영된 것으로 보고 `parameter-group get`이나 `binlog list`로 확인하라고 안내한다. `copy`의 `--quiet`은 새 `parameterGroupId`를 출력한다.
- `parameter-group set-parameters`는 파라미터 그룹의 값만 바꾼다. 미리보기는 바뀌는 항목만 전후 값과 적용 유형을 보이고, 값이 이미 같으면 요청하지 않는다. 연결된 DB 인스턴스에는 적용되지 않으며 재시작이 필요한 파라미터(`applyType` `FILE`, 추정)는 경고한다. `reset`은 기본값과 다른 항목만 되돌린다.
- `instance set-parameter-group`은 `parameterGroupId`만 보낸다. 엔진 버전이 다르면 종료 코드 3이고, 현재 그룹과 값이 다른 파라미터에 재시작이 필요한 것이 있으면 미리보기에 적는다.
- `binlog purge --before <파일>`은 그 파일을 남기고 직전까지 지운다. 파일이 없으면 종료 코드 3이고, 가장 오래된 파일이면 요청하지 않는다. 미리보기에 지울 파일 수와 크기 합을 보이고 특정 시점 복원이 안 될 수 있다고 경고한다.
- `storage expand --size <GB>`는 현재보다 작으면 종료 코드 3이고 2048 GB 를 넘으면 요청 전에 막는다. 같은 크기는 `unchanged`다. 자동 확장을 쓰고 있으면 현재 설정을 함께 보낸다.
- 복원 명령(`backup restore`, `restore point-in-time`, `restore from-object-storage`)은 새 DB 인스턴스를 만든다([[adr-053]]). 지정한 항목만 본문에 담고 나머지는 서버가 원본 값으로 채운다. 시점 복원의 `--time`은 시간대가 있는 ISO 8601이어야 하고 `restoration-info`의 범위 밖이면 종료 코드 3이다. 오브젝트 스토리지에서 복원은 원본이 없어 사양·포트·파라미터 그룹·서브넷·가용성 영역·스토리지·백업 설정을 모두 받는다.
- 오브젝트 스토리지 API 비밀번호(`backup export`, `restore from-object-storage`, `certificate export`, `log-file export`)는 `--password-file`이나 표준 입력으로만 받고 어떤 출력에도 담지 않는다. 테넌트 ID는 32자리 16진수가 아니면 종료 코드 3이다.
- `log-file get`은 한 번에 65533바이트까지만 받는다. 표준 출력은 제어 문자를 치환하고, `--output-file`은 새 파일에 `0600`으로 쓰며 이미 있으면 종료 코드 3이다.
- 알림 그룹·사용자 그룹·이벤트 구독의 `update`는 현재 값을 읽어 지정한 항목만 바꾸고, 응답 본문 없는 PUT 이 생략한 필드를 기본값으로 바꿀 수 있어 현재 값을 포함한 전체를 보낸다. 목록은 `--add-*`, `--remove-*`로 더하고 빼며 같은 값을 더하면서 빼거나 없는 값을 빼면 종료 코드 3이다([[adr-054]]).
- 알림이 가지 않는 설정(비활성, 이메일과 SMS 모두 끔, 감시 대상이나 수신자 없음)은 `get`과 쓰기 미리보기에서 stderr 로 경고한다. 사용자 그룹 `delete`는 그 그룹을 쓰는 알림 그룹과 이벤트 구독을 먼저 찾아 경고한다.
- 응답 본문이 없는 삭제·수정은 오류로 끝나면 목록이나 상세를 다시 읽어 반영 여부를 확인한다. 보안 그룹 규칙 쓰기는 작업(`jobId`)을 돌려주므로 `--wait`를 쓴다.
- 지표·이벤트 조회의 시각(`--from`, `--to`)은 시간대가 있는 ISO 8601이고 요청에는 항상 `+09:00`(콜론 있음)으로 바꿔 보낸다. `--last 1h`는 지금까지의 기간이다.
- DB 인스턴스 수명주기 명령은 요청 전에 상태를 확인한다([[adr-052]]). 삭제 보호가 켜진 DB 인스턴스의 `delete`, 고가용성 DB 인스턴스의 `restart --force`, 고가용성이 아닌 DB 인스턴스의 `restart --online-failover`, 읽기 복제본이 아닌 `promote`, Primary가 아닌 `replicate`는 종료 코드 3이다. `create`는 사양·서브넷·엔진 버전·스토리지 유형이 목록에 있는지와 파라미터 그룹의 엔진 버전을 본 뒤 미리보기를 낸다. 이미 사용 가능한 `start`, 이미 중지된 `stop`, 같은 값의 삭제 보호 변경과 `modify`는 `unchanged`로 요청하지 않는다.
- `restart --force`와 삭제 보호 변경은 응답에 작업이 없어 `--wait`가 없다. 응답 본문 없는 쓰기(`parameter-group set-parameters`·`reset`, 삭제 보호 변경)가 HTTP 5xx로 끝나면 대상을 다시 읽어 값이 모두 반영됐는지 보고, 반영됐으면 종료 코드 0과 stderr 경고로, 아니면 오류로 끝낸다.
- `instance create`의 DB 사용자 비밀번호는 `user create`와 같은 규칙으로 받고 미리보기에도 싣지 않는다. 유지 관리는 `instance maintenances` 목록 조회만 있고 실행·예약은 콘솔에서 한다.
- `instance rebuild`는 정상 Primary(`MASTER`)를 종료 코드 3으로 막는다. `ha repair`·`split`은 장애 조치된 Primary가 아니면 경고만 한다.

### Private DNS

IaaS Keystone 토큰과 network endpoint 를 쓰고, 경로는 `/v2.0/privatedns/zones` 아래다([[adr-055]]).
일반망은 `kr1`, `kr2`, `kr3`, 공공망은 `kr1` 만 받는다. 다른 region 은 profile 과 region 을 해석한 뒤 토큰 발급 전에 종료 코드 3으로 끝난다.
`privatedns zone list` 로 zone 을 찾고, zone 이름이나 UUID 를 `record` 명령의 첫 인수로 넘긴다.
zone 이름은 끝의 `.` 를 생략해도 된다. 레코드 세트는 UUID, FQDN(끝이 `.`), zone 기준 상대 이름, zone apex 를 뜻하는 `@` 로 고른다. 상대 이름이 이미 zone 이름으로 끝나면 FQDN 으로 보고 zone 이름을 다시 붙이지 않으며, zone 밖의 FQDN 은 종료 코드 3이다.
같은 이름에 타입이 다른 레코드 세트가 여럿이면 `--type` 을 요구하고, 없으면 후보 `타입:UUID` 와 함께 종료 코드 3으로 끝난다.
목록 응답에 `zones_links`, `rrsets_links` 의 `rel: next` 가 있으면 그 `marker` 로 끝까지 이어 받는다. 빈 목록은 성공이다.

#### Private DNS 쓰기

zone 과 레코드 세트의 `create`, `update`, `delete` 는 같은 흐름을 따른다.

```mermaid
flowchart TD
  A[인수와 옵션 검증] -->|형식 오류, --yes 와 --dry-run 모두 없음, 바꿀 옵션 없음| E3[종료 코드 3, 요청 없음]
  A --> B[profile, iaas 자격증명, region 해석]
  B -->|설정 없음| E4[종료 코드 4]
  B -->|지원하지 않는 region| E3r[종료 코드 3, 토큰 발급 없음]
  B --> C[Keystone 토큰, zone 이름 해석]
  C -->|zone 없음, 이름 중복| E3z[종료 코드 3, 쓰기 없음]
  C --> D[대상 조회: 레코드 세트 해석, 현재 값, VPC 이름 해석, 남은 레코드 수]
  D -->|레코드 없음, 이름과 타입 중복, SOA 나 apex NS 대상, VPC 목록이 빔, VPC 없음| E3b[종료 코드 3, 쓰기 없음]
  D -->|zone delete 에 사용자 레코드가 남음, --force 없음| E3f[개수 안내, 종료 코드 3, 쓰기 없음]
  D --> F{--dry-run 인가}
  F -->|그렇다| P[method, 경로, 병합된 본문 출력, 종료 코드 0]
  F -->|아니다, --yes 있음| G[쓰기 요청]
  G -->|HTTP 400, 409| K[서버 NeutronError.message 덧붙여 종료]
  G -->|HTTP 404| N[대상 없음 API 오류]
  G -->|HTTP 5xx, 시간 초과, 연결 오류| X[반영 여부 불명, list 로 확인 안내]
  G -->|성공| OK[결과 출력, 종료 코드 0]
```

- `--dry-run` 과 `--yes` 를 함께 주면 `--dry-run` 이 이긴다. `--dry-run` 도 대상 조회와 사전 검사를 똑같이 하고 쓰기만 하지 않는다.
- `update` 는 현재 값을 읽은 뒤 사용자가 준 옵션만 바꿔 전체 본문을 보낸다. 레코드 세트의 `--record` 는 목록 전체를 바꾸고, `--type` 은 대상을 고르는 데만 쓴다. zone 의 VPC 는 `--add-network`, `--remove-network` 로 더하고 뺀다. `--network` 는 전체 교체이며 다른 두 옵션과 함께 쓸 수 없다. 이미 연결된 VPC 추가는 무시하고, 연결되지 않은 VPC 제거는 종료 코드 3이다.
- 조회와 PUT 사이에 다른 사용자가 같은 대상을 바꾸면 그 변경을 덮어쓴다. CLI 는 이를 막지 않는다.
- zone 생성 응답의 상태는 `BUILD` 이고 CLI 는 `ACTIVE` 를 기다리지 않는다. 레코드를 만들기 전에 `privatedns zone get` 으로 상태를 확인한다.
- 결과를 모르는 실패 뒤에는 `privatedns record list` 나 `zone list` 로 반영 여부를 확인한 뒤 다시 실행한다.
- `--quiet` 은 `create`, `update` 에서 대상 UUID 를, `delete` 에서 지운 UUID 를 출력한다. `--dry-run` 은 보낼 요청을 stdout 에 출력하고, `--dry-run --quiet` 만 아무것도 출력하지 않는다.

### DNS Plus

`dnsplus.appkey`를 요청 경로에 넣어 호출한다. 인증 헤더와 region이 없고, 망은 profile `environment`로 고른다([[adr-049]]).
`dnsplus zone list`로 존 이름이나 ID를 찾고, 레코드 세트 명령의 `--zone`에 넘긴다. 존 이름은 끝 점과 대소문자를 맞춰 비교한다.
공식 API에 존 단건 조회가 없어 `zone get`은 목록을 좁혀 읽는다.

#### DNS Plus 쓰기

`recordset create`와 `recordset delete`는 같은 흐름을 따른다.

```mermaid
flowchart TD
  A[인수 검증] -->|형식 오류, TTL 범위 밖| E3[종료 코드 3, 요청 없음]
  A --> W{--yes 나 --dry-run 인가}
  W -->|둘 다 없다| E3w[종료 코드 3, 요청 없음]
  W --> B[profile, appkey, 망 해석]
  B -->|설정 없음| E4[종료 코드 4]
  B --> C[존 해석]
  C -->|없거나 이름이 같은 존이 여럿| E3z[종료 코드 3, 쓰기 없음]
  C --> D[레코드 세트 목록 조회]
  D -->|create 인데 같은 이름이 있다, delete 인데 대상이 없거나 여럿이다| E3b[종료 코드 3, 쓰기 없음]
  D -->|delete 대상이 SOA| E3s[종료 코드 3, 쓰기 없음]
  D --> F{--dry-run 인가}
  F -->|그렇다| P[보낼 요청 출력, 앱키는 가림, 종료 코드 0]
  F -->|아니다| G[쓰기 요청]
  G -->|봉투 실패| K[서버 메시지로 종료, 종료 코드 1, 앱키 오류는 2]
  G --> OK[결과 출력, 종료 코드 0]
```

- 이름 비교는 끝 점을 붙인 소문자 FQDN 으로 한다. `create` 의 `--name` 이 존 밖이면 종료 코드 3이다.
- `create` 는 같은 이름이 타입과 관계없이 있으면 멈춘다. 쓰기 결과를 모르는 실패(시간 초과, 연결 오류) 뒤에는 `recordset list` 로 반영 여부를 확인한 다음 다시 실행한다.
- `--quiet` 은 `recordsetId` 만 출력한다. 미리보기는 stdout 에 요청을 내고 `--quiet` 에는 아무것도 내지 않는다.

### Pipeline

profile 공통 UAK 의 OAuth 토큰과 `pipeline.appkey` 로 Pipeline 수동 실행 API v1.1 을 한 번 호출한다. 망은 profile `environment`, region 은 `--region`(공공망은 `kr1` 만)으로 고른다.
검증 순서는 인수 → `--yes`/`--dry-run` → profile 해석 → region → appkey → (`--dry-run` 이면 출력 후 종료) → UAK 확인 → 진행 표시 시작 → 토큰 발급 → 호출이다. 앞 단계에서 실패하면 진행 표시를 시작하지 않고 토큰도 발급하지 않으며 API 도 부르지 않는다.
`--dry-run`은 보낼 요청만 출력하고 appkey 와 토큰은 내지 않는다. `--json` 도 응답 `body` 에서 appkey 를 뺀다.
실행은 실제 배포를 일으키므로 재시도하지 않는다. HTTP 4xx 와 봉투 실패는 확정 실패이고, HTTP 5xx(게이트웨이 뒤에서 접수됐을 수 있다), 요청 뒤 timeout·연결 끊김, 봉투가 아닌 응답, `lastExecutionId` 없는 성공 응답은 접수됐을 수 있어 콘솔 실행 이력을 확인하기 전에 다시 실행하지 않도록 안내한다.
실행 상태 조회 API 가 없어 `--quiet`의 실행 ID 로 콘솔 실행 이력에서 결과를 확인한다.

## 공개 스킬 수명주기

활성 경로는 Claude Code 의 `~/.claude/skills/nhncloud-cli` 와 Codex 의 `~/.agents/skills/nhncloud-cli` 두 곳이다([[adr-043]]).
두 경로는 같은 관리 저장소를 가리키며, 네 하위 명령은 Codex 설치 여부와 관계없이 두 경로를 함께 다룬다.

`nhncloud skills status`는 경로마다 활성 링크, 관리 저장소 매니페스트와 콘텐츠 해시를 비교한다.
다른 링크를 거쳐 관리 저장소에 닿는 링크는 `realpath` 가 관리 저장소 안이면 관리형으로 판정한다.
전체 상태는 `corrupt`, `modified`, `unmanaged`, `broken`, `outdated`, `missing`, `current` 순으로 두 경로 가운데 먼저 해당하는 값이다.
두 경로가 모두 `current` 일 때만 `current` 이고, `--quiet` 는 이 전체 상태 토큰을 낸다.
조회가 끝나면 상태와 관계없이 종료 코드는 0 이다.

```mermaid
flowchart TD
  start([skills install 또는 update]) --> inspect[두 경로를 모두 검사]
  inspect --> cur{두 경로 모두 current}
  cur -->|예| noop[변경 없이 unchanged 출력]
  cur -->|아니오| guard{한 경로라도 unmanaged, modified, corrupt}
  guard -->|예, --force 없음| reject[어느 경로도 바꾸지 않고 종료 코드 3]
  guard -->|아니오, 또는 --force| repo[관리 저장소 준비 또는 재사용]
  repo --> same{두 경로의 부모가 같은 실제 디렉터리}
  same -->|예| one[전환 대상 하나로 합침]
  same -->|아니오| two[current 가 아닌 경로마다 전환 대상]
  one & two --> temp[전환 대상마다 임시 링크 생성]
  temp --> switch[순서대로 사용자 항목 백업 후 rename 으로 전환]
  switch -->|한 경로 실패| rollback[이미 바꾼 경로를 이전 항목으로 되돌림]
  rollback -->|되돌리기 성공| fail[종료 코드 3, 원래 오류 표시]
  rollback -->|되돌리기 실패| failkeep[종료 코드 3, 되돌리지 못한 경로와 백업 경로 표시]
  switch -->|모두 성공| verify[두 경로 다시 검사]
  verify -->|current 아님| rollback
  verify -->|current| done[결과 출력]
```

- 사용자 항목이나 수정·손상된 관리 저장소는 기본 보존하고, `--force` 로 교체할 때도 백업한다.
- Claude Code 경로만 최신인 기존 설치는 전체 상태가 `missing` 이고, `install` 이나 `update` 가 Codex 경로만 새로 연결한다.
- 동시에 두 번 실행하면 관리 저장소는 같은 이름으로 수렴하고, 링크 전환은 경로마다 `rename` 으로 원자적이라 마지막 실행의 링크가 남는다.

uninstall은 두 경로를 먼저 검사한다.
한 경로라도 실제 디렉터리나 알 수 없는 링크이면 어느 링크도 지우지 않고 종료 코드 3 으로 끝난다.
없는 경로는 건너뛰고, 인식 가능한 활성 링크만 지운다. 관리 저장소는 보존한다.
두 번째 경로의 제거가 실패하면 먼저 지운 링크를 되돌린 뒤 실패한다.

## 실패와 자동화 계약

- 설정 오류, 인수 오류, 인증 오류와 API 오류는 서로 다른 종료 코드로 구분한다.
- 자격증명 파일 손상과 존재하지 않는 profile 오류는 원인을 그대로 표시한다.
  서비스 자격증명 블록이나 필수 appkey만 없을 때 해당 서비스의 `configure` 명령을 안내한다.
  대상 서비스는 [data-schema.md](data-schema.md)의 「profile 해석 순서」 절을 따른다.
- JSON 모드에서도 경고와 오류를 stdout에 섞지 않는다.
- API 문서와 실제 응답이 다르면 타입을 추측해 넓히지 않고 실측 근거를 남긴다.
- 자동화 흐름은 prompt를 기다리지 않고 같은 입력에 같은 출력과 종료 코드를 반환한다.

문제 해결 순서는 [troubleshooting.md](../skills/nhncloud-cli/references/troubleshooting.md)를 따른다.
