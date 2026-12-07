import { ExitPromptError } from "@inquirer/core";
import { Command } from "commander";
import { getProfileEnvironment, getUserAccessKey, resolveProfileName } from "../../config/credentials.js";
import type { CloudEnvironment } from "../../config/types.js";
import { printJson, type OutputOptions } from "../../formatters/table.js";
import { dockerLogin } from "../../services/ncr/docker-login.js";
import { NhnCloudCliError } from "../../utils/errors.js";
import { EXIT_PARAM_ERROR } from "../../utils/exit-codes.js";
import { createNcrClient, resolveAppKey } from "./helpers.js";

interface LoginOptions extends OutputOptions {
  dryRun?: boolean;
  profile?: string;
  region?: string;
}

const registryHosts: Record<CloudEnvironment, RegExp> = {
  real: /^[a-z0-9][a-z0-9-]{0,49}-kr[123]-registry\.container\.nhncloud\.com$/,
  gov: /^[a-z0-9][a-z0-9-]{0,50}-kr-registry\.container\.gov-nhncloud\.com$/,
};
const loginPreview = "docker login <registry-host> -u <uak-id> --password-stdin";

function registryHost(address: unknown, environment: CloudEnvironment): string | undefined {
  if (typeof address !== "string") return undefined;
  const match = /^(?:https:\/\/)?([a-z0-9.-]+)(?:\/[a-z0-9._-]+)?$/i.exec(address);
  if (!match || match[0] !== address) return undefined;
  const host = match[1]?.toLowerCase();
  return host && registryHosts[environment].test(host) ? host : undefined;
}

async function selectRegistry(
  opts: LoginOptions,
  profileName: string,
  environment: CloudEnvironment,
): Promise<string> {
  const { client } = await createNcrClient({ region: opts.region, profile: profileName });
  const appKey = await resolveAppKey(profileName);
  const registries = await client.listRegistries(appKey);
  const choices = new Set<string>();
  for (const registry of registries) {
    const host = registryHost(registry.uri, environment);
    if (host) choices.add(host);
  }

  const hosts = [...choices.keys()];
  const [firstHost] = hosts;
  if (!firstHost) {
    throw new NhnCloudCliError("로그인할 수 있는 NCR 레지스트리 주소가 없습니다.", EXIT_PARAM_ERROR);
  }
  if (hosts.length === 1) return firstHost;
  if (!process.stdin.isTTY || !process.stderr.isTTY || opts.json || opts.quiet) {
    throw new NhnCloudCliError(
      "NCR 레지스트리가 여러 개입니다. ncr list로 확인한 뒤 주소를 지정하세요.",
      EXIT_PARAM_ERROR,
    );
  }

  const { select } = await import("@inquirer/prompts");
  try {
    return await select({
      message: "로그인할 NCR 레지스트리를 선택하세요.",
      choices: hosts.map((host) => ({ name: host, value: host })),
    }, { output: process.stderr });
  } catch (error) {
    if (error instanceof ExitPromptError) {
      throw new NhnCloudCliError("NCR 레지스트리 선택을 취소했습니다.", EXIT_PARAM_ERROR);
    }
    throw error;
  }
}

export const loginCommand = new Command("login")
  .description("프로필의 User Access Key로 Docker를 NCR에 로그인시킨다")
  .argument("[registry]", "NCR 레지스트리 주소 (생략하면 목록에서 선택)")
  .option("--region <region>", "주소를 생략했을 때 조회할 NCR 리전", "kr1")
  .option("--profile <name>", "사용할 profile 이름")
  .option("--dry-run", "Docker를 실행하지 않고 값이 가려진 명령을 출력한다")
  .action(async (address: string | undefined, _opts: unknown, cmd: Command) => {
    const opts = cmd.optsWithGlobals<LoginOptions>();
    const profileName = await resolveProfileName(opts.profile);
    const environment = await getProfileEnvironment(profileName);
    const host = address === undefined
      ? await selectRegistry(opts, profileName, environment)
      : registryHost(address, environment);
    if (!host) {
      throw new NhnCloudCliError(
        `선택한 프로필의 망(${environment === "gov" ? "공공망" : "일반망"})에 맞는 NCR 레지스트리 주소를 지정하세요.`,
        EXIT_PARAM_ERROR,
      );
    }

    if (opts.dryRun) {
      if (opts.json) printJson({ command: loginPreview });
      else process.stdout.write(loginPreview + "\n");
      return;
    }

    const key = await getUserAccessKey(profileName);
    const { storedUnencrypted } = await dockerLogin(host, key);
    if (storedUnencrypted) {
      process.stderr.write(
        "경고: Docker가 자격증명을 설정 파일(기본 ~/.docker/config.json)에 암호화 없이 base64로 저장했습니다. credsStore 설정(macOS는 osxkeychain)을 권장합니다.\n",
      );
    }
    if (opts.json) printJson({ registry: host });
    else process.stdout.write((opts.quiet ? host : `Docker 로그인 성공: ${host}`) + "\n");
  });
