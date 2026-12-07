import { Command } from "commander";
import chalk from "chalk";
import { ExitPromptError } from "@inquirer/core";
import {
  resolveProfileName,
  setUserAccessKey,
  setServiceCredential,
  setIaasCredential,
  listProfilesWithUak,
  getUserAccessKey,
  getStoredProfileEnvironment,
  setProfileEnvironment,
} from "../config/credentials.js";
import { parseConfigureEnvironment, resolveConfigureEnvironment } from "./configure-environment.js";
import {
  verifyUserAccessKey,
  verifyLogncrash,
  verifyIaas,
  verifyNcr,
  verifyNcs,
  verifyDnsplus,
} from "./configure-verify.js";
import { NhnCloudCliError } from "../utils/errors.js";
import { EXIT_AUTH_ERROR, EXIT_CONFIG_ERROR, EXIT_PARAM_ERROR } from "../utils/exit-codes.js";
import type { UserAccessKey, ServiceCredential, IaasCredential, CloudEnvironment } from "../config/types.js";
import { sanitizeMultilineForTerminal } from "../utils/terminal.js";

interface ConfigureOptions {
  profile?: string;
  environment?: string;
  uakId?: string;
  uakSecret?: string;
  logncrashAppkey?: string;
  logncrashSecret?: string;
  iaasTenantId?: string;
  iaasUsername?: string;
  iaasPassword?: string;
  iaasRegion?: string;
  ncrAppkey?: string;
  ncsAppkey?: string;
  apigatewayAppkey?: string;
  skmAppkey?: string;
  rdsMysqlAppkey?: string;
  dnsplusAppkey?: string;
  pipelineAppkey?: string;
  deployAppkey?: string;
  verify: boolean;
}

/** 대화형 iaas 질문 앞에 보이는 값 찾는 곳 안내. 콘솔 메뉴 이름은 바뀔 수 있어 공식 문서 주소를 함께 둔다. */
const IAAS_VALUE_GUIDE =
  "  ※ 값 찾는 곳: 프로젝트 콘솔 → Compute → Instance 화면 오른쪽 위 「API 엔드포인트 설정」\n" +
  "    - tenantId: 창 맨 위의 테넌트 ID\n" +
  "    - API 비밀번호: 같은 창의 「API 비밀번호 설정」 에서 정한 값 (콘솔 로그인 비밀번호가 아닙니다)\n" +
  "    - IAM username: 콘솔 로그인 계정 ID (NHN Cloud 회원은 이메일 형식, IAM 계정은 IAM 계정 ID)\n" +
  "    - 공공망 profile 은 조직 전용 공공망 콘솔에서 확인합니다\n" +
  "    - 안내: https://docs.nhncloud.com/ko/nhncloud/ko/public-api/iaas-token/\n";

/**
 * 공통 저장·검증 로직. 대화형/비대화형 양쪽에서 호출.
 */
async function saveAndVerify(
  profileName: string,
  environment: CloudEnvironment,
  uak: UserAccessKey | undefined,
  logncrash: ServiceCredential | undefined,
  iaas: IaasCredential | undefined,
  ncr: ServiceCredential | undefined,
  ncs: ServiceCredential | undefined,
  apigateway: ServiceCredential | undefined,
  skm: ServiceCredential | undefined,
  rdsMysql: ServiceCredential | undefined,
  deploy: ServiceCredential | undefined,
  doVerify: boolean,
  logncrashUak: UserAccessKey | undefined = uak,
  dnsplus: ServiceCredential | undefined = undefined,
  pipeline: ServiceCredential | undefined = undefined,
): Promise<void> {
  // 연결 테스트
  if (doVerify) {
    // 공공망 profile의 자격증명은 공공망 검증 주소로만 보낸다(ADR-037).
    if (uak) {
      const ok = await verifyUserAccessKey(uak, environment);
      if (ok) {
        process.stderr.write(chalk.green("  ✓ UAK 연결 성공\n"));
      } else {
        throw new NhnCloudCliError(
          "UAK 인증 실패 — uak-id / uak-secret 을 확인하세요.",
          EXIT_AUTH_ERROR,
        );
      }
    }

    if (logncrash) {
      if (!logncrashUak) {
        throw new NhnCloudCliError(
          "logncrash Search v3 검증에는 공통 UAK가 필요합니다. --uak-id와 UAK secret을 함께 설정하거나 기존 profile에 UAK를 설정하세요.",
          EXIT_CONFIG_ERROR,
        );
      }
      const ok = await verifyLogncrash(logncrashUak, logncrash.appkey ?? "", environment);
      if (ok) {
        process.stderr.write(chalk.green("  ✓ logncrash 연결 성공\n"));
      } else {
        throw new NhnCloudCliError(
          "logncrash 인증 실패 — appkey 또는 UAK를 확인하세요.",
          EXIT_AUTH_ERROR,
        );
      }
    }

    if (iaas) {
      const ok = await verifyIaas(iaas, environment);
      if (ok) {
        process.stderr.write(chalk.green("  ✓ iaas 연결 성공\n"));
      } else {
        throw new NhnCloudCliError(
          "iaas 인증 실패 — tenantId / username / API 비밀번호를 확인하세요.",
          EXIT_AUTH_ERROR,
        );
      }
    }

    if (ncr) {
      // NCR 은 인증 secret 으로 공통 UAK 를 쓰므로(ADR-016) UAK 없이는 검증 불가.
      // logncrash/iaas 와 달리 단독 검증이 안 되는 비대칭 — UAK 가 없으면 skip 을 명시 경고.
      if (uak) {
        const appkey = ncr.appkey ?? "";
        const ok = await verifyNcr(uak, appkey, environment);
        if (ok) {
          // verify 는 kr1 가정(verifyNcr) — 사용자가 region 을 인지하도록 표기.
          process.stderr.write(chalk.green("  ✓ ncr 연결 성공 (kr1)\n"));
        } else {
          throw new NhnCloudCliError(
            "ncr 인증 실패 — appkey 또는 UAK 를 확인하세요.",
            EXIT_AUTH_ERROR,
          );
        }
      } else {
        process.stderr.write(
          chalk.yellow(
            "  ⚠ ncr verify 건너뜀 — 이번 설정에 UAK 가 없습니다. ncr 명령은 공통 UAK 가 필요하니 먼저 설정하세요.\n",
          ),
        );
      }
    }

    if (dnsplus) {
      // DNS Plus 는 appkey 하나로 인증하므로 UAK 없이 검증한다(ADR-049).
      const ok = await verifyDnsplus(dnsplus.appkey ?? "", environment);
      if (ok) {
        process.stderr.write(chalk.green("  ✓ dnsplus 연결 성공\n"));
      } else {
        throw new NhnCloudCliError("dnsplus 인증 실패 — appkey 를 확인하세요.", EXIT_AUTH_ERROR);
      }
    }

    if (ncs) {
      // NCS 도 인증 secret 으로 공통 UAK 를 쓰므로(ADR-020) UAK 없이는 검증 불가.
      // ncr 과 동일한 비대칭 — UAK 가 없으면 skip 을 대칭 문구로 경고.
      if (uak) {
        const appkey = ncs.appkey ?? "";
        const ok = await verifyNcs(uak, appkey, environment);
        if (ok) {
          // verify 는 kr1 가정(verifyNcs) — 사용자가 region 을 인지하도록 표기.
          process.stderr.write(chalk.green("  ✓ ncs 연결 성공 (kr1)\n"));
        } else {
          throw new NhnCloudCliError(
            "ncs 인증 실패 — appkey 또는 UAK 를 확인하세요.",
            EXIT_AUTH_ERROR,
          );
        }
      } else {
        process.stderr.write(
          chalk.yellow(
            "  ⚠ ncs verify 건너뜀 — 이번 설정에 UAK 가 없습니다. ncs 명령은 공통 UAK 가 필요하니 먼저 설정하세요.\n",
          ),
        );
      }
    }
  }

  // 머지 저장. 새 공공망 profile 은 environment 를 먼저 남긴다(일반망은 생략).
  await setProfileEnvironment(profileName, environment);
  if (uak) {
    await setUserAccessKey(profileName, uak);
  }
  if (logncrash) {
    await setServiceCredential(profileName, "logncrash", logncrash);
  }
  if (iaas) {
    await setIaasCredential(profileName, iaas);
  }
  if (ncr) {
    await setServiceCredential(profileName, "ncr", ncr);
  }
  if (ncs) {
    await setServiceCredential(profileName, "ncs", ncs);
  }
  if (apigateway) {
    await setServiceCredential(profileName, "apigateway", apigateway);
  }
  if (skm) {
    await setServiceCredential(profileName, "skm", skm);
  }
  if (rdsMysql) {
    await setServiceCredential(profileName, "rds-mysql", rdsMysql);
  }
  if (dnsplus) {
    await setServiceCredential(profileName, "dnsplus", dnsplus);
  }
  // Pipeline 은 부작용 없는 확인 호출이 없어 연결 테스트 없이 저장만 한다.
  if (pipeline) {
    await setServiceCredential(profileName, "pipeline", pipeline);
  }
  if (deploy) {
    await setServiceCredential(profileName, "deploy", deploy);
  }

  process.stderr.write(chalk.green(`\n✓ profile "${profileName}" 설정이 저장되었습니다.\n`));
}

async function runInteractive(opts: ConfigureOptions, requested: CloudEnvironment | undefined): Promise<void> {
  const { input, password, confirm } = await import("@inquirer/prompts");

  // 1. profile 이름
  const defaultProfile = await resolveProfileName(opts.profile);
  const profileName = await input({
    message: "profile 이름을 입력하세요",
    default: defaultProfile,
  });

  // 2. 망 — 새 profile 이고 --environment 가 없을 때만 묻는다. 기존 profile 의 망은 바꾸지 않는다(ADR-037).
  const stored = await getStoredProfileEnvironment(profileName);
  let chosen = requested;
  if (stored === undefined && chosen === undefined) {
    const isGov = await confirm({ message: "공공망(gov) profile 인가요?", default: false });
    chosen = isGov ? "gov" : "real";
  }
  const environment = resolveConfigureEnvironment(profileName, stored, chosen);

  // 3. UAK — 다른 profile 에 이미 있으면 재사용 여부 확인 (멀티 프로젝트 UAK 중복 완화)
  let uak: UserAccessKey | undefined;
  // 같은 망의 profile 에서만 UAK 를 가져온다(ADR-037).
  const profilesWithUak = (await listProfilesWithUak(environment)).filter((p) => p !== profileName);

  if (profilesWithUak.length > 0) {
    const reuse = await confirm({
      message:
        profilesWithUak.length === 1
          ? `기존 profile "${profilesWithUak[0]}" 의 UAK 를 재사용하시겠습니까?`
          : "기존 profile 의 UAK 를 재사용하시겠습니까?",
      default: true,
    });

    if (reuse) {
      let sourceProfile = profilesWithUak[0]!;
      if (profilesWithUak.length > 1) {
        const { select } = await import("@inquirer/prompts");
        sourceProfile = await select({
          message: "어느 profile 의 UAK 를 사용하시겠습니까?",
          choices: profilesWithUak.map((p) => ({ value: p, name: p })),
        });
      }
      uak = await getUserAccessKey(sourceProfile);
    }
  }

  if (!uak) {
    process.stderr.write(chalk.gray("\n— 개인 UAK (User Access Key) —\n"));
    const uakId = await input({
      message: "UAK ID",
    });
    const uakSecret = await password({
      message: "UAK Secret",
      mask: "*",
    });
    uak = { id: uakId, secret: uakSecret };
  }

  // 3. logncrash 설정 여부
  let logncrash: ServiceCredential | undefined;
  const setupLogncrash = await confirm({
    message: "logncrash 자격증명도 설정하시겠습니까?",
    default: false,
  });

  if (setupLogncrash) {
    process.stderr.write(chalk.gray("\n— logncrash 자격증명 —\n"));
    const appkey = await input({
      message: "logncrash appkey",
      validate: (v) => v.trim().length > 0 || "logncrash appkey 를 입력하세요",
    });
    logncrash = { appkey: appkey.trim() };
  }

  // 4. iaas 설정 여부
  let iaas: IaasCredential | undefined;
  const setupIaas = await confirm({
    message: "iaas (Compute) 자격증명도 설정하시겠습니까?",
    default: false,
  });

  if (setupIaas) {
    process.stderr.write(chalk.gray("\n— iaas (Compute) 자격증명 —\n"));
    process.stderr.write(chalk.yellow(IAAS_VALUE_GUIDE));
    const { select } = await import("@inquirer/prompts");
    const tenantId = await input({ message: "tenantId (테넌트 ID)" });
    const iaasUsername = await input({ message: "IAM username" });
    const iaasPassword = await password({ message: "API 비밀번호", mask: "*" });
    const region = await select({
      message: "region",
      choices: [
        { value: "kr1", name: "kr1 (한국 판교)" },
        { value: "kr2", name: "kr2 (한국 평촌)" },
        { value: "kr3", name: "kr3 (한국 광주)" },
        { value: "jp1", name: "jp1 (일본 도쿄)" },
      ],
      default: "kr1",
    });
    iaas = { tenantId, username: iaasUsername, password: iaasPassword, region };
  }

  // 5. ncr 설정 여부
  let ncr: ServiceCredential | undefined;
  const setupNcr = await confirm({
    message: "ncr 자격증명도 설정하시겠습니까?",
    default: false,
  });

  if (setupNcr) {
    process.stderr.write(chalk.gray("\n— ncr (Container Registry) 자격증명 —\n"));
    const ncrAppkey = await input({
      message: "ncr appkey",
      validate: (v) => v.trim().length > 0 || "ncr appkey 를 입력하세요",
    });
    ncr = { appkey: ncrAppkey.trim() };
  }

  // 6. ncs 설정 여부
  let ncs: ServiceCredential | undefined;
  const setupNcs = await confirm({
    message: "ncs 자격증명도 설정하시겠습니까?",
    default: false,
  });

  if (setupNcs) {
    process.stderr.write(chalk.gray("\n— ncs (Container Service) 자격증명 —\n"));
    const ncsAppkey = await input({
      message: "ncs appkey",
      validate: (v) => v.trim().length > 0 || "ncs appkey 를 입력하세요",
    });
    ncs = { appkey: ncsAppkey.trim() };
  }

  // 7. deploy 설정 여부
  let deploy: ServiceCredential | undefined;
  const setupDeploy = await confirm({
    message: "deploy 자격증명도 설정하시겠습니까?",
    default: false,
  });

  if (setupDeploy) {
    process.stderr.write(chalk.gray("\n— deploy 자격증명 —\n"));
    const deployAppkey = await input({
      message: "deploy appkey",
      validate: (v) => v.trim().length > 0 || "deploy appkey 를 입력하세요",
    });
    deploy = { appkey: deployAppkey.trim() };
  }

  // 8. 연결 테스트 + 저장
  if (opts.verify) {
    process.stderr.write(chalk.gray("\n— 연결 테스트 중… —\n"));
  }

  if (opts.verify) {
    // 대화형: 실패 시 저장 여부 재확인
    try {
      await saveAndVerify(profileName, environment, uak, logncrash, iaas, ncr, ncs, undefined, undefined, undefined, deploy, true, uak);
    } catch (err) {
      if (err instanceof NhnCloudCliError && err.exitCode === EXIT_AUTH_ERROR) {
        // 여기서 catch 해 대화를 이어가므로 index.ts 의 출력 관문을 지나지 않는다.
        process.stderr.write(chalk.red(`  ✗ ${sanitizeMultilineForTerminal(err.message)}\n`));
        const saveDespite = await confirm({
          message: "검증 실패에도 저장하시겠습니까?",
          default: false,
        });
        if (!saveDespite) {
          process.stderr.write(chalk.yellow("저장이 취소되었습니다.\n"));
          return;
        }
        await saveAndVerify(profileName, environment, uak, logncrash, iaas, ncr, ncs, undefined, undefined, undefined, deploy, false, uak);
      } else {
        throw err;
      }
    }
  } else {
    await saveAndVerify(profileName, environment, uak, logncrash, iaas, ncr, ncs, undefined, undefined, undefined, deploy, false, uak);
  }
}

async function runNonInteractive(opts: ConfigureOptions, requested: CloudEnvironment | undefined): Promise<void> {
  // secret 은 환경변수로도 받는다 — cmdline 인수는 `ps aux` 로 평문 노출되므로 권장.
  const uakSecret = opts.uakSecret ?? process.env["NHNCLOUD_UAK_SECRET"];
  const iaasPassword = opts.iaasPassword ?? process.env["NHNCLOUD_IAAS_PASSWORD"];

  if (opts.uakId !== undefined && opts.uakId.trim().length === 0) {
    throw new NhnCloudCliError("--uak-id 값은 비어 있을 수 없습니다.", EXIT_PARAM_ERROR);
  }
  if (uakSecret !== undefined && uakSecret.length === 0) {
    throw new NhnCloudCliError("UAK secret 값은 비어 있을 수 없습니다.", EXIT_PARAM_ERROR);
  }
  if ((opts.uakId !== undefined) !== (uakSecret !== undefined)) {
    throw new NhnCloudCliError(
      "비대화형 모드에서 --uak-id와 UAK secret은 함께 지정해야 합니다.",
      EXIT_PARAM_ERROR,
    );
  }
  if (opts.logncrashAppkey !== undefined && opts.logncrashAppkey.trim().length === 0) {
    throw new NhnCloudCliError("--logncrash-appkey 값은 비어 있을 수 없습니다.", EXIT_PARAM_ERROR);
  }
  if (opts.apigatewayAppkey !== undefined && opts.apigatewayAppkey.trim().length === 0) {
    throw new NhnCloudCliError("--apigateway-appkey 값은 비어 있을 수 없습니다.", EXIT_PARAM_ERROR);
  }
  if (opts.skmAppkey !== undefined && opts.skmAppkey.trim().length === 0) {
    throw new NhnCloudCliError("--skm-appkey 값은 비어 있을 수 없습니다.", EXIT_PARAM_ERROR);
  }
  if (opts.rdsMysqlAppkey !== undefined && opts.rdsMysqlAppkey.trim().length === 0) {
    throw new NhnCloudCliError("--rds-mysql-appkey 값은 비어 있을 수 없습니다.", EXIT_PARAM_ERROR);
  }
  if (opts.dnsplusAppkey !== undefined && opts.dnsplusAppkey.trim().length === 0) {
    throw new NhnCloudCliError("--dnsplus-appkey 값은 비어 있을 수 없습니다.", EXIT_PARAM_ERROR);
  }
  if (opts.pipelineAppkey !== undefined && opts.pipelineAppkey.trim().length === 0) {
    throw new NhnCloudCliError("--pipeline-appkey 값은 비어 있을 수 없습니다.", EXIT_PARAM_ERROR);
  }
  if (opts.deployAppkey !== undefined && opts.deployAppkey.trim().length === 0) {
    throw new NhnCloudCliError("--deploy-appkey 값은 비어 있을 수 없습니다.", EXIT_PARAM_ERROR);
  }
  if (opts.logncrashSecret !== undefined) {
    process.stderr.write(
      chalk.yellow(
        "경고: --logncrash-secret은 폐기 예정이며 Search v3 인증에 사용하거나 저장하지 않습니다.\n",
      ),
    );
  }

  const profileName = await resolveProfileName(opts.profile);
  // 기존 profile 과 다른 망이면 연결 테스트와 저장 전에 멈춘다(ADR-037).
  const environment = resolveConfigureEnvironment(
    profileName,
    await getStoredProfileEnvironment(profileName),
    requested,
  );

  const uak: UserAccessKey | undefined =
    opts.uakId !== undefined && uakSecret !== undefined
      ? { id: opts.uakId.trim(), secret: uakSecret }
      : undefined;

  const logncrash: ServiceCredential | undefined =
    opts.logncrashAppkey?.trim() ? { appkey: opts.logncrashAppkey.trim() } : undefined;

  const iaas: IaasCredential | undefined =
    opts.iaasTenantId && opts.iaasUsername && iaasPassword
      ? {
          tenantId: opts.iaasTenantId,
          username: opts.iaasUsername,
          password: iaasPassword,
          region: opts.iaasRegion ?? "kr1",
        }
      : undefined;

  const ncr: ServiceCredential | undefined = opts.ncrAppkey?.trim()
    ? { appkey: opts.ncrAppkey.trim() }
    : undefined;

  const ncs: ServiceCredential | undefined = opts.ncsAppkey?.trim()
    ? { appkey: opts.ncsAppkey.trim() }
    : undefined;

  const apigateway: ServiceCredential | undefined = opts.apigatewayAppkey?.trim()
    ? { appkey: opts.apigatewayAppkey.trim() }
    : undefined;

  const skm: ServiceCredential | undefined = opts.skmAppkey?.trim()
    ? { appkey: opts.skmAppkey.trim() }
    : undefined;

  const rdsMysql: ServiceCredential | undefined = opts.rdsMysqlAppkey?.trim()
    ? { appkey: opts.rdsMysqlAppkey.trim() }
    : undefined;

  const dnsplus: ServiceCredential | undefined = opts.dnsplusAppkey?.trim()
    ? { appkey: opts.dnsplusAppkey.trim() }
    : undefined;

  const pipeline: ServiceCredential | undefined = opts.pipelineAppkey?.trim()
    ? { appkey: opts.pipelineAppkey.trim() }
    : undefined;

  const deploy: ServiceCredential | undefined = opts.deployAppkey?.trim()
    ? { appkey: opts.deployAppkey.trim() }
    : undefined;

  if (!uak && !logncrash && !iaas && !ncr && !ncs && !apigateway && !skm && !rdsMysql && !dnsplus && !pipeline && !deploy) {
    throw new NhnCloudCliError(
      "비대화형 모드: --uak-id + UAK secret, --logncrash-appkey,\n" +
        "--iaas-tenant-id + --iaas-username + iaas password,\n" +
        "--ncr-appkey, --ncs-appkey, --apigateway-appkey, --skm-appkey, --rds-mysql-appkey, --dnsplus-appkey, --pipeline-appkey,\n" +
        "또는 --deploy-appkey 중 하나가 필요합니다.\n" +
        "secret/password 는 노출 방지를 위해 환경변수 권장:\n" +
        "NHNCLOUD_UAK_SECRET / NHNCLOUD_IAAS_PASSWORD.",
      EXIT_PARAM_ERROR,
    );
  }

  let logncrashUak = uak;
  if (opts.verify && logncrash && !logncrashUak) {
    logncrashUak = await getUserAccessKey(profileName);
  }

  if (opts.verify) {
    process.stderr.write(chalk.gray("연결 테스트 중…\n"));
  }

  await saveAndVerify(
    profileName,
    environment,
    uak,
    logncrash,
    iaas,
    ncr,
    ncs,
    apigateway,
    skm,
    rdsMysql,
    deploy,
    opts.verify,
    logncrashUak,
    dnsplus,
    pipeline,
  );
}

export const configureCommand = new Command("configure")
  .description("자격증명 설정 마법사 (대화형 + flag)")
  .option("--profile <name>", "대상 profile 이름 (기본: default)")
  .option(
    "--environment <env>",
    "새 profile 의 망: private(일반망, 기본) 또는 gov(공공망). 기존 profile 의 망은 바꿀 수 없음",
  )
  .option("--uak-id <id>", "개인 UAK ID (비대화형)")
  .option("--uak-secret <secret>", "개인 UAK Secret (비대화형, 노출 방지로 env NHNCLOUD_UAK_SECRET 권장)")
  .option("--logncrash-appkey <key>", "logncrash appkey (비대화형)")
  .option("--logncrash-secret <secret>", "폐기 예정: Search v3에서는 사용·저장하지 않음")
  .option("--iaas-tenant-id <id>", "iaas tenantId / 테넌트 ID (비대화형)")
  .option("--iaas-username <user>", "iaas IAM username (비대화형)")
  .option(
    "--iaas-password <pass>",
    "iaas API 비밀번호 (비대화형, 노출 방지로 env NHNCLOUD_IAAS_PASSWORD 권장)",
  )
  .option("--iaas-region <region>", "iaas region (기본: kr1)", "kr1")
  .option("--ncr-appkey <key>", "ncr appkey (비대화형)")
  .option("--ncs-appkey <key>", "ncs appkey (비대화형)")
  .option("--apigateway-appkey <key>", "API Gateway appkey (비대화형)")
  .option("--skm-appkey <key>", "Secure Key Manager appkey (비대화형)")
  .option("--rds-mysql-appkey <key>", "RDS for MySQL appkey (비대화형)")
  .option("--dnsplus-appkey <key>", "DNS Plus appkey (비대화형)")
  .option("--pipeline-appkey <key>", "Pipeline appkey (비대화형)")
  .option("--deploy-appkey <key>", "deploy appkey (비대화형)")
  .option("--no-verify", "연결 테스트 생략")
  .action(async (opts: ConfigureOptions) => {
    const hasFlag =
      opts.uakId !== undefined ||
      opts.uakSecret !== undefined ||
      opts.logncrashAppkey !== undefined ||
      opts.logncrashSecret !== undefined ||
      opts.iaasTenantId !== undefined ||
      opts.iaasUsername !== undefined ||
      opts.iaasPassword !== undefined ||
      opts.ncrAppkey !== undefined ||
      opts.ncsAppkey !== undefined ||
      opts.apigatewayAppkey !== undefined ||
      opts.skmAppkey !== undefined ||
      opts.rdsMysqlAppkey !== undefined ||
      opts.dnsplusAppkey !== undefined ||
      opts.pipelineAppkey !== undefined ||
      opts.deployAppkey !== undefined;

    // 잘못된 --environment 는 프롬프트와 API 호출 전에 사용법 오류로 멈춘다.
    const requested = opts.environment === undefined ? undefined : parseConfigureEnvironment(opts.environment);

    try {
      if (hasFlag) {
        await runNonInteractive(opts, requested);
      } else {
        await runInteractive(opts, requested);
      }
    } catch (err) {
      // ExitPromptError: Ctrl-C 취소 처리
      if (err instanceof ExitPromptError) {
        process.stderr.write(chalk.yellow("\n취소되었습니다.\n"));
        return;
      }
      throw err;
    }
  });
