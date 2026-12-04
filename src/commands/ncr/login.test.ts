import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { Command } from "commander";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EXIT_API_ERROR, EXIT_CONFIG_ERROR, EXIT_PARAM_ERROR } from "../../utils/exit-codes.js";
import { loginCommand } from "./login.js";

const mocks = vi.hoisted(() => ({
  spawn: vi.fn(),
  getUserAccessKey: vi.fn(),
  getProfileEnvironment: vi.fn(),
  resolveProfileName: vi.fn(),
  createNcrClient: vi.fn(),
  resolveAppKey: vi.fn(),
  listRegistries: vi.fn(),
  select: vi.fn(),
}));

vi.mock("node:child_process", () => ({ spawn: mocks.spawn }));
vi.mock("../../config/credentials.js", () => ({
  resolveProfileName: mocks.resolveProfileName,
  getProfileEnvironment: mocks.getProfileEnvironment,
  getUserAccessKey: mocks.getUserAccessKey,
}));
vi.mock("./helpers.js", () => ({
  createNcrClient: mocks.createNcrClient,
  resolveAppKey: mocks.resolveAppKey,
}));
vi.mock("@inquirer/prompts", () => ({ select: mocks.select }));

const realHost = "example-kr1-registry.container.nhncloud.com";
const govHost = "example-kr-registry.container.gov-nhncloud.com";
const otherHost = "other-kr1-registry.container.nhncloud.com";
const key = { id: "test-uak-id", secret: "test-uak-secret" };
const stdinTty = Object.getOwnPropertyDescriptor(process.stdin, "isTTY");
const stderrTty = Object.getOwnPropertyDescriptor(process.stderr, "isTTY");

function setTTY(value: boolean) {
  Object.defineProperty(process.stdin, "isTTY", { configurable: true, value });
  Object.defineProperty(process.stderr, "isTTY", { configurable: true, value });
}

function run(...args: string[]) {
  return new Command("ncr")
    .option("--json")
    .option("--quiet")
    .addCommand(loginCommand)
    .parseAsync(["login", ...args], { from: "user" });
}

function mockDocker({ code = 0, stderr = "", spawnError }: {
  code?: number;
  stderr?: string;
  spawnError?: string;
} = {}) {
  const child = Object.assign(new EventEmitter(), {
    stdin: new PassThrough(),
    stderr: new PassThrough(),
  });
  const end = vi.spyOn(child.stdin, "end");
  mocks.spawn.mockImplementationOnce(() => {
    queueMicrotask(() => {
      if (spawnError) child.emit("error", Object.assign(new Error("spawn error"), { code: spawnError }));
      child.stderr.end(stderr, () => child.emit("close", code, null));
    });
    return child;
  });
  return end;
}

describe("ncr login", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.resolveProfileName.mockImplementation(async (name?: string) => name ?? "default");
    mocks.getUserAccessKey.mockResolvedValue(key);
    mocks.getProfileEnvironment.mockResolvedValue("real");
    mocks.createNcrClient.mockResolvedValue({ client: { listRegistries: mocks.listRegistries } });
    mocks.resolveAppKey.mockResolvedValue("test-appkey");
    vi.spyOn(process.stdout, "write").mockReturnValue(true);
    vi.spyOn(process.stderr, "write").mockReturnValue(true);
    setTTY(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (stdinTty) Object.defineProperty(process.stdin, "isTTY", stdinTty);
    else Reflect.deleteProperty(process.stdin, "isTTY");
    if (stderrTty) Object.defineProperty(process.stderr, "isTTY", stderrTty);
    else Reflect.deleteProperty(process.stderr, "isTTY");
    // Commander는 같은 Command 인스턴스를 여러 번 실행하면 옵션 값을 유지한다.
    for (const option of loginCommand.options) {
      loginCommand.setOptionValue(option.attributeName(), option.defaultValue);
    }
  });

  it("공공망 프로필의 비밀값을 Docker 표준 입력에만 전달한다", async () => {
    mocks.getProfileEnvironment.mockResolvedValue("gov");
    const stdinEnd = mockDocker({ stderr: `registry response: ${key.secret}\n` });

    await run(govHost, "--profile", "public-sector", "--json");

    expect(mocks.getUserAccessKey).toHaveBeenCalledWith("public-sector");
    expect(mocks.createNcrClient).not.toHaveBeenCalled();
    expect(mocks.spawn).toHaveBeenCalledWith(
      "docker", ["login", govHost, "-u", key.id, "--password-stdin"],
      { stdio: ["pipe", "ignore", "pipe"] },
    );
    expect(stdinEnd).toHaveBeenCalledWith(key.secret + "\n");
    expect(process.stdout.write).toHaveBeenCalledWith(JSON.stringify({ registry: govHost }, null, 2) + "\n");
    expect(process.stderr.write).not.toHaveBeenCalled();
  });

  it.each([realHost, `https://${realHost}/project`])("주소를 검증하고 미리보기만 출력한다 (%s)", async (address) => {
    await run(address, "--dry-run");

    expect(process.stdout.write).toHaveBeenCalledWith(
      "docker login <registry-host> -u <uak-id> --password-stdin\n",
    );
    expect(mocks.getUserAccessKey).not.toHaveBeenCalled();
    expect(mocks.createNcrClient).not.toHaveBeenCalled();
    expect(mocks.spawn).not.toHaveBeenCalled();
  });

  it.each([
    govHost,
    `${realHost}.example.com`,
    `http://${realHost}`,
    `https://${realHost}@example.com`,
    `${realHost}:5000`,
    `${realHost}\n`,
    "",
  ])("일반망 NCR 주소가 아니면 Docker를 실행하지 않는다 (%s)", async (address) => {
    await expect(run(address)).rejects.toMatchObject({ exitCode: EXIT_PARAM_ERROR });
    expect(mocks.spawn).not.toHaveBeenCalled();
  });

  it("공공망 프로필에 일반망 주소를 거부한다", async () => {
    mocks.getProfileEnvironment.mockResolvedValue("gov");
    await expect(run(realHost)).rejects.toMatchObject({ exitCode: EXIT_PARAM_ERROR });
    expect(mocks.spawn).not.toHaveBeenCalled();
  });

  it("같은 호스트의 여러 레지스트리는 한 주소로 보고 자동으로 사용한다", async () => {
    mocks.listRegistries.mockResolvedValue([
      { uri: `${realHost}/first` }, { uri: `${realHost}/second` },
      { uri: `${govHost}/third` }, { uri: null },
    ]);
    mockDocker();

    await run("--profile", "example", "--region", "kr1", "--quiet");

    expect(mocks.resolveAppKey).toHaveBeenCalledWith("example");
    expect(mocks.createNcrClient).toHaveBeenCalledWith(expect.objectContaining({ profile: "example", region: "kr1" }));
    expect(mocks.listRegistries).toHaveBeenCalledWith("test-appkey");
    expect(mocks.select).not.toHaveBeenCalled();
    expect(process.stdout.write).toHaveBeenCalledWith(realHost + "\n");
  });

  it("터미널에서 여러 주소 중 고른 호스트로 로그인한다", async () => {
    setTTY(true);
    mocks.listRegistries.mockResolvedValue([{ uri: realHost }, { uri: otherHost }]);
    mocks.select.mockResolvedValue(otherHost);
    mockDocker();

    await run();

    expect(mocks.select).toHaveBeenCalledWith(expect.objectContaining({
      choices: [{ name: realHost, value: realHost }, { name: otherHost, value: otherHost }],
    }), { output: process.stderr });
    expect(mocks.spawn).toHaveBeenCalledWith("docker", expect.arrayContaining([otherHost]), expect.anything());
  });

  it("비대화형 환경에 여러 주소가 있으면 입력 오류로 끝난다", async () => {
    mocks.listRegistries.mockResolvedValue([{ uri: realHost }, { uri: otherHost }]);
    await expect(run()).rejects.toMatchObject({ exitCode: EXIT_PARAM_ERROR });
    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.spawn).not.toHaveBeenCalled();
  });

  it("사용할 수 있는 주소가 없으면 입력 오류로 끝난다", async () => {
    mocks.listRegistries.mockResolvedValue([{ uri: null }]);
    await expect(run()).rejects.toMatchObject({ exitCode: EXIT_PARAM_ERROR });
    expect(mocks.spawn).not.toHaveBeenCalled();
  });

  it("Docker가 파일 저장을 경고하면 stderr에 한 줄을 출력한다", async () => {
    mockDocker({ stderr: "WARNING! Your credentials are stored unencrypted in '/docker/config.json'.\n" });
    await run(realHost);
    expect(process.stderr.write).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("osxkeychain"));
    expect(process.stdout.write).toHaveBeenCalledWith(expect.stringContaining(realHost));
  });

  it("Docker 실패 시 원문 출력은 버리고 종료 코드를 안내한다", async () => {
    mockDocker({ code: 1, stderr: key.secret });
    await expect(run(realHost)).rejects.toMatchObject({
      exitCode: EXIT_API_ERROR,
      message: expect.stringContaining("종료 코드 1"),
    });
    expect(process.stdout.write).not.toHaveBeenCalled();
    expect(process.stderr.write).not.toHaveBeenCalled();
  });

  it("Docker가 설치되지 않았으면 설정 오류로 끝난다", async () => {
    mockDocker({ spawnError: "ENOENT" });
    await expect(run(realHost)).rejects.toMatchObject({ exitCode: EXIT_CONFIG_ERROR });
  });
});
