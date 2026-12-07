# NCR Reference

## 설정

공통 UAK가 필요하다. 레지스트리 목록과 상세 정보를 조회하려면 NCR appkey도 설정한다.

```bash
nhncloud configure --uak-id <uak-id> --uak-secret <uak-secret> --ncr-appkey <appkey>
```

기본 region은 `kr1`이고, `kr1`, `kr2`, `kr3`를 지원한다.
공공망 profile(`"environment": "gov"`)의 NCR API는 `kr1`만 지원한다.

## Registry 조회

```bash
nhncloud commands --json | jq '.commands[] | select(.path|startswith("ncr"))'
nhncloud ncr list --json
nhncloud ncr list --region kr2 --json
nhncloud ncr get <registry> --json
```

`ncr list --json`은 `registries` wrapper를 언랩한 registry 배열이다.
`ncr get --json`은 `registry` wrapper를 언랩한 단일 registry 객체다.

## Docker 로그인

```bash
nhncloud ncr login example-kr1-registry.container.nhncloud.com --dry-run
nhncloud ncr login example-kr-registry.container.gov-nhncloud.com --profile public-sector
nhncloud ncr login --region kr2
```

레지스트리 주소를 직접 지정하면 NCR appkey 없이 Docker에 로그인할 수 있다.
공공망 프로필은 공공망 주소를, 일반망 프로필은 일반망 주소를 사용한다.
`ncr list`가 반환하는 `uri`를 입력하면 로그인에는 호스트만 사용한다.
주소를 생략하면 해당 리전의 목록에서 로그인할 호스트를 고른다. 호스트가 하나면 자동으로 사용하며 비대화형 환경에서는 호스트가 여러 개일 때 주소가 필요하다.

성공하면 `--json`은 `registry` 필드에 호스트를 담고, `--quiet`은 호스트만 출력한다.
`--dry-run`은 호스트와 UAK를 가린 명령을 출력한다. 주소를 생략한 미리보기는 NCR 목록을 조회한다.

Docker는 자격증명 저장 도구가 없으면 설정 파일(기본 `~/.docker/config.json`)에 자격증명을 암호화 없이 base64로 저장할 수 있다.
Docker의 `credsStore` 설정을 권장한다. macOS에서는 `osxkeychain`을 사용할 수 있다.

## Image와 tag 조회

```bash
nhncloud ncr images <registry> --json
nhncloud ncr tags <registry> <repository> --json
```

`ncr images --json`은 repository 배열이다.
`ncr tags --json`은 tag 배열이다.

## 체이닝 예시

```bash
nhncloud ncr list --json | jq -r '.[].name'
nhncloud ncr get <registry> --json
nhncloud ncr images <registry> --json | jq -r '.[].repository'
nhncloud ncr images <registry> --json | jq '.[] | {repository, artifact_count}'
nhncloud ncr tags <registry> <repository> --json | jq -r '.[].tag'
nhncloud ncr tags <registry> <repository> --json | jq 'sort_by(.push_time) | last | .tag'
```

## 주의사항

- Harbor REST 경로는 NHN 공통 봉투가 아니므로 wrapper unwrap을 기대하지 않는다.
- registry나 repository 인수는 공백 또는 빈값이면 입력 오류다.
