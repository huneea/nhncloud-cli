import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import type { UserAccessKey } from "../../config/types.js";
import { NhnCloudCliError } from "../../utils/errors.js";
import { EXIT_API_ERROR, EXIT_CONFIG_ERROR } from "../../utils/exit-codes.js";

export function dockerLogin(host: string, key: UserAccessKey): Promise<{ storedUnencrypted: boolean }> {
  return new Promise((resolve, reject) => {
    const child = spawn("docker", ["login", host, "-u", key.id, "--password-stdin"], {
      stdio: ["pipe", "ignore", "pipe"],
    });
    let storedUnencrypted = false;
    let stdinFailed = false;

    // Docker나 credential helper의 원문 출력에는 자격증명이 포함될 수 있다.
    const stderr = createInterface({ input: child.stderr });
    stderr.on("line", (line) => {
      if (/^WARNING!?\s+Your (?:credentials are|password will be) stored unencrypted in /i.test(line)) {
        storedUnencrypted = true;
      }
    });
    child.stdin.on("error", () => {
      stdinFailed = true;
    });
    child.once("error", (error: NodeJS.ErrnoException) => {
      reject(new NhnCloudCliError(
        error.code === "ENOENT"
          ? "Docker CLI를 찾을 수 없습니다. Docker를 설치하고 PATH를 확인하세요."
          : "Docker CLI를 실행할 수 없습니다.",
        EXIT_CONFIG_ERROR,
      ));
    });
    child.once("close", (code, signal) => {
      if (code === 0 && !stdinFailed) {
        resolve({ storedUnencrypted });
        return;
      }
      reject(new NhnCloudCliError(
        `Docker 로그인에 실패했습니다 (${signal ?? `종료 코드 ${code}`}). Docker 설정과 NCR 접근 권한을 확인하세요.`,
        EXIT_API_ERROR,
      ));
    });

    child.stdin.end(key.secret + "\n");
  });
}
