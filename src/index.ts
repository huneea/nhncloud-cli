import { Command, CommanderError } from "commander";
import chalk from "chalk";
import { setQuiet } from "./utils/spinner.js";
import { warnLegacyDeployTargets } from "./config/credentials.js";
import { NhnCloudCliError } from "./utils/errors.js";
import { sanitizeMultilineForTerminal } from "./utils/terminal.js";
import { setRequestTimeoutMs } from "./api/timeout.js";
import { installProxy, resolveProxySettings } from "./api/proxy.js";
import { parseIntegerOption } from "./commands/parse-options.js";
import { configureCommanderExitCodes } from "./commands/commander-errors.js";
import { configureGlobalOptionsHelp } from "./commands/help.js";
import { CLI_VERSION } from "./version.js";
import { configureCommand } from "./commands/configure.js";
import { skillsCommand } from "./commands/skills.js";
import { doctorCommand } from "./commands/doctor.js";
import { searchCommand } from "./commands/logncrash/search.js";
import { sendCommand } from "./commands/logncrash/send.js";
import { exportCommand } from "./commands/logncrash/export.js";
import { availableTokenCommand } from "./commands/logncrash/available-token.js";
import { runCommand } from "./commands/deploy/run.js";
import { artifactsCommand } from "./commands/deploy/artifacts.js";
import { serverGroupsCommand } from "./commands/deploy/server-groups.js";
import { scenariosCommand } from "./commands/deploy/scenarios.js";
import { historiesCommand } from "./commands/deploy/histories.js";
import { binaryGroupsCommand } from "./commands/deploy/binary-groups.js";
import { binariesCommand } from "./commands/deploy/binaries.js";
import { uploadCommand } from "./commands/deploy/upload.js";
import { downloadCommand } from "./commands/deploy/download.js";
import { listCommand } from "./commands/instance/list.js";
import { listCommand as volumeListCommand } from "./commands/volume/list.js";
import { getCommand as volumeGetCommand } from "./commands/volume/get.js";
import { createCommand as volumeCreateCommand } from "./commands/volume/create.js";
import { attachCommand as volumeAttachCommand } from "./commands/volume/attach.js";
import { detachCommand as volumeDetachCommand } from "./commands/volume/detach.js";
import { deleteCommand as volumeDeleteCommand } from "./commands/volume/delete.js";
import { listCommand as networkListCommand } from "./commands/network/list.js";
import { subnetCommand } from "./commands/network/subnet.js";
import { securityGroupCommand } from "./commands/network/security-group.js";
import { listCommand as fipListCommand } from "./commands/floatingip/list.js";
import { createCommand as fipCreateCommand } from "./commands/floatingip/create.js";
import { deleteCommand as fipDeleteCommand } from "./commands/floatingip/delete.js";
import { flavorsCommand } from "./commands/instance/flavors.js";
import { availabilityZonesCommand } from "./commands/instance/availability-zones.js";
import { getCommand } from "./commands/instance/get.js";
import { createCommand } from "./commands/instance/create.js";
import { deleteCommand } from "./commands/instance/delete.js";
import { startCommand, stopCommand, rebootCommand } from "./commands/instance/power.js";
import { resizeCommand, resizeConfirmCommand, resizeRevertCommand } from "./commands/instance/resize.js";
import { imagesCommand } from "./commands/instance/images.js";
import { keypairsCommand } from "./commands/instance/keypairs.js";
import { keypairCommand } from "./commands/instance/keypair.js";
import { volumeCommand as instanceVolumeCommand } from "./commands/instance/volume.js";
import { volumesCommand } from "./commands/instance/volumes.js";
import { securityGroupCommand as instanceSecurityGroupCommand } from "./commands/instance/security-group.js";
import { listCommand as ncrListCommand } from "./commands/ncr/list.js";
import { loginCommand as ncrLoginCommand } from "./commands/ncr/login.js";
import { getCommand as ncrGetCommand } from "./commands/ncr/get.js";
import { imagesCommand as ncrImagesCommand } from "./commands/ncr/images.js";
import { tagsCommand as ncrTagsCommand } from "./commands/ncr/tags.js";
import { createCommandsCommand } from "./commands/commands.js";
import { supportsCommand as nksSupportsCommand } from "./commands/nks/supports.js";
import { clusterCommand as nksClusterCommand } from "./commands/nks/cluster.js";
import { nodegroupCommand as nksNodegroupCommand } from "./commands/nks/nodegroup.js";
import { addonCommand as nksAddonCommand, addonTypeCommand as nksAddonTypeCommand } from "./commands/nks/addon.js";
import { templateCommand as ncsTemplateCommand } from "./commands/ncs/template.js";
import { workloadCommand as ncsWorkloadCommand } from "./commands/ncs/workload.js";
import { malwareCommand as ncsMalwareCommand } from "./commands/ncs/malware.js";
import { serviceCommand as apiGatewayServiceCommand } from "./commands/apigateway/service.js";
import { resourceCommand as apiGatewayResourceCommand } from "./commands/apigateway/resource.js";
import { stageCommand as apiGatewayStageCommand } from "./commands/apigateway/stage.js";
import { confirmCommand as skmConfirmCommand } from "./commands/skm/confirm.js";
import { keystoreCommand as skmKeystoreCommand } from "./commands/skm/keystore.js";
import { keyCommand as skmKeyCommand } from "./commands/skm/key.js";
import { secretCommand as skmSecretCommand } from "./commands/skm/secret.js";
import { symmetricKeyCommand as skmSymmetricKeyCommand } from "./commands/skm/symmetric-key.js";
import { asymmetricKeyCommand as skmAsymmetricKeyCommand } from "./commands/skm/asymmetric-key.js";
import { instanceCommand as rdsMysqlInstanceCommand } from "./commands/rds-mysql/instance.js";
import { schemaCommand as rdsMysqlSchemaCommand } from "./commands/rds-mysql/schema.js";
import { userCommand as rdsMysqlUserCommand } from "./commands/rds-mysql/user.js";
import { jobCommand as rdsMysqlJobCommand } from "./commands/rds-mysql/job.js";
import { backupCommand as rdsMysqlBackupCommand, backupInfoCommand as rdsMysqlBackupInfoCommand } from "./commands/rds-mysql/backup.js";
import { binlogCommand as rdsMysqlBinlogCommand } from "./commands/rds-mysql/binlog.js";
import { haCommandGroup as rdsMysqlHaCommand } from "./commands/rds-mysql/ha.js";
import { parameterGroupCommand as rdsMysqlParameterGroupCommand } from "./commands/rds-mysql/parameter-group.js";
import { availabilityZoneCommand as rdsMysqlAvailabilityZoneCommand, dbVersionCommand as rdsMysqlDbVersionCommand, flavorCommand as rdsMysqlFlavorCommand, projectCommand as rdsMysqlProjectCommand, subnetCommand as rdsMysqlSubnetCommand } from "./commands/rds-mysql/lookup.js";
import { storageCommand as rdsMysqlStorageCommand } from "./commands/rds-mysql/storage.js";
import { restoreCommand as rdsMysqlRestoreCommand } from "./commands/rds-mysql/restore.js";
import { certificateCommand as rdsMysqlCertificateCommand } from "./commands/rds-mysql/certificate.js";
import { logFileCommand as rdsMysqlLogFileCommand } from "./commands/rds-mysql/log-file.js";
import { dbSecurityGroupCommand as rdsMysqlDbSecurityGroupCommand } from "./commands/rds-mysql/security-group.js";
import { userGroupCommand as rdsMysqlUserGroupCommand } from "./commands/rds-mysql/user-group.js";
import { notificationGroupCommand as rdsMysqlNotificationGroupCommand } from "./commands/rds-mysql/notification-group.js";
import { metricCommand as rdsMysqlMetricCommand } from "./commands/rds-mysql/metric.js";
import { eventCommand as rdsMysqlEventCommand, eventSubscriptionCommand as rdsMysqlEventSubscriptionCommand } from "./commands/rds-mysql/event.js";
import { zoneCommand as dnsplusZoneCommand } from "./commands/dnsplus/zone.js";
import { recordsetCommand as dnsplusRecordsetCommand } from "./commands/dnsplus/recordset.js";
import { executeCommand as pipelineExecuteCommand } from "./commands/pipeline/execute.js";
import { listCommand as loadBalancerListCommand } from "./commands/loadbalancer/list.js";
import { getCommand as loadBalancerGetCommand } from "./commands/loadbalancer/get.js";
import { ipaclCommand as loadBalancerIpAclCommand } from "./commands/loadbalancer/ipacl.js";
import {
  clearIpAclCommand as loadBalancerClearIpAclCommand,
  setIpAclCommand as loadBalancerSetIpAclCommand,
} from "./commands/loadbalancer/binding.js";
import { listenerCommand as loadBalancerListenerCommand } from "./commands/loadbalancer/listener.js";
import { poolCommand as loadBalancerPoolCommand } from "./commands/loadbalancer/pool.js";
import { healthMonitorCommand as loadBalancerHealthMonitorCommand } from "./commands/loadbalancer/healthmonitor.js";
import { l7PolicyCommand as loadBalancerL7PolicyCommand } from "./commands/loadbalancer/l7policy.js";
import { certificateCommand as loadBalancerCertificateCommand } from "./commands/loadbalancer/certificate.js";
import { recordCommand as privateDnsRecordCommand } from "./commands/privatedns/record.js";
import { zoneCommand as privateDnsZoneCommand } from "./commands/privatedns/zone.js";

const rootAgentHints = `
Agent hints:
  - Prefer --json for structured output.
  - Use --quiet only when the command documents a one-line core value.
  - Use --profile <name> to avoid relying on default profile.
  - For IaaS/NKS commands, use --region <region> when region matters.
  - Run "nhncloud commands --json" to inspect command paths and options.
`;

const logncrashAgentWorkflow = `
Agent workflow:
  1. nhncloud logncrash available-token --json
  2. nhncloud logncrash search --query '*' --from 1h --to now --json
  3. nhncloud logncrash export --query '<lucene>' --from 1h --to now --output logs.jsonl
`;

const deployAgentWorkflow = `
Agent workflow:
  1. nhncloud deploy artifacts --json
  2. nhncloud deploy server-groups --artifact-id <artifact-id> --json
  3. nhncloud deploy run --artifact-id <artifact-id> --server-group-id <server-group-id> --scenario-ids <ids>
`;

const instanceAgentWorkflow = `
Agent workflow:
  1. nhncloud instance images --json
  2. nhncloud instance flavors --detail --json
  3. nhncloud instance list --json
`;

const networkAgentWorkflow = `
Agent workflow:
  1. nhncloud network list --json
  2. nhncloud network subnet list --json
  3. nhncloud network security-group list --json
  4. nhncloud network security-group ports <group> --json
`;

const volumeAgentWorkflow = `
Agent workflow:
  1. nhncloud volume list --json
  2. nhncloud volume get <volume-id> --json
  3. 연결과 삭제는 volume attach/detach/delete. detach·delete 는 --dry-run 으로 대상을 확인하고 --yes 로 실행한다.
`;

const floatingIpAgentWorkflow = `
Agent workflow:
  1. nhncloud floatingip list --json
  2. nhncloud floatingip create --json
`;

const loadbalancerAgentWorkflow = `
Agent workflow:
  1. nhncloud loadbalancer list --json
  2. nhncloud loadbalancer ipacl list --json
  3. nhncloud loadbalancer ipacl target list <group> --json
  4. 쓰기 전에는 --profile, --region, --yes, --json을 명시한다.
  5. 대상 변경은 기본으로 재바인딩한다. exit code 1이면 rebind.failed[].retry_argv를 읽는다.
  6. listener·pool·healthmonitor·l7policy·certificate 쓰기는 먼저 --dry-run 으로 요청 본문을 확인하고 --yes 로 보낸다.
  7. 쓰기 뒤 HTTP 409 면 loadbalancer get 으로 provisioning_status 가 ACTIVE 인지 보고 다시 실행한다.
`;

const privatednsAgentWorkflow = `
Agent workflow:
  1. nhncloud privatedns zone list --json
  2. nhncloud privatedns record list <zone> --json
  3. nhncloud privatedns record create <zone> --name <name> --type A --record <ip> --dry-run --json
  4. 같은 명령을 --yes 로 보낸다. 수정은 record update 로 바꿀 옵션만 준다(나머지는 현재 값 유지).
  5. 이름이 같은 레코드 세트가 여럿이면 --type 을 붙인다. SOA 와 zone apex NS 는 바꿀 수 없다.
  6. zone 생성 직후 상태는 BUILD 다. zone get 으로 ACTIVE 를 확인한 뒤 레코드를 만든다.
`;

const ncrAgentWorkflow = `
Agent workflow:
  1. nhncloud ncr list --json
  2. nhncloud ncr images <registry> --json
  3. nhncloud ncr tags <registry> <repository> --json
  Docker 로그인 명령 미리보기: nhncloud ncr login <registry-address> --dry-run
`;

const nksAgentWorkflow = `
Agent workflow:
  1. nhncloud nks supports --json
  2. nhncloud nks cluster list --json
  3. nhncloud nks cluster get <cluster> --json
`;

const ncsAgentWorkflow = `
Agent workflow:
  1. nhncloud ncs template list --json
  2. nhncloud ncs workload list --json
  3. nhncloud ncs workload get <id> --json
`;

const program = new Command();

// Commander 기본값을 두지 않아 미지정 시 환경변수를 해석할 수 있게 한다.
program
  .name("nhncloud")
  .description("NHN Cloud CLI — AI agent & terminal friendly")
  .version(CLI_VERSION)
  .option("--json", "JSON 형식으로 출력")
  .option("--quiet", "최소 출력 (자동화용)")
  .option("--no-color", "색상 비활성화")
  .option("--request-timeout <sec>", "HTTP 요청 타임아웃 (초, 기본 30, 범위 1~3600). NHNCLOUD_REQUEST_TIMEOUT 로도 지정")
  .option("--proxy <url>", "HTTP 요청에 쓸 프록시 URL. HTTPS_PROXY·HTTP_PROXY 보다 우선하고 NO_PROXY 는 그대로 따른다")
  .addHelpText("after", rootAgentHints);

// 전역 옵션 훅 — no-color: chalk 비활성화 / json·quiet: spinner 비활성화
program.hook("preAction", async () => {
  const opts = program.opts<{
    color: boolean;
    json?: boolean;
    quiet?: boolean;
    requestTimeout?: string;
    proxy?: string;
  }>();
  // 빈 문자열은 미지정으로 취급한다. `NHNCLOUD_REQUEST_TIMEOUT= nhncloud ...` 처럼 셸에서 값을 비우거나
  // `export TIMEOUT=${USER_TIMEOUT:-}` 로 넘기는 경우 ?? 만으로는 걸러지지 않아 모든 명령이 exit 3 이 된다.
  const rawTimeout = opts.requestTimeout ?? process.env["NHNCLOUD_REQUEST_TIMEOUT"];
  const timeoutValue = rawTimeout === "" ? undefined : rawTimeout;
  const timeoutSec = timeoutValue === undefined
    ? undefined
    : parseIntegerOption(
      timeoutValue,
      opts.requestTimeout !== undefined ? "--request-timeout" : "NHNCLOUD_REQUEST_TIMEOUT",
      { min: 1, max: 3600 },
    );
  // 잘못된 프록시 값은 HTTP 요청이 없는 명령에서도 여기서 종료 코드 3으로 끝난다(ADR-044).
  const proxySettings = resolveProxySettings(opts.proxy, process.env);

  if (!opts.color || process.env["NO_COLOR"]) {
    chalk.level = 0;
  }
  if (opts.json || opts.quiet) {
    setQuiet(true);
  }
  if (timeoutSec !== undefined) {
    setRequestTimeoutMs(timeoutSec * 1000);
  }
  if (proxySettings) {
    await installProxy(proxySettings);
  }
});

// configure 명령
program.addCommand(configureCommand);

// logncrash 커맨드 그룹
const logncrashCommand = new Command("logncrash")
  .description("Log & Crash 관련 명령")
  .addHelpText("after", logncrashAgentWorkflow);
logncrashCommand.addCommand(availableTokenCommand);
logncrashCommand.addCommand(searchCommand);
logncrashCommand.addCommand(sendCommand);
logncrashCommand.addCommand(exportCommand);

program.addCommand(logncrashCommand);

// deploy 커맨드 그룹
const deployCommand = new Command("deploy")
  .description("NHN Cloud Deploy 관련 명령")
  .addHelpText("after", deployAgentWorkflow);
// 폐지된 deploy.targets 경고는 하위 명령 진입 전 한 곳에서만 낸다 (ADR-033).
// 하위 명령의 action 에 두면 구형 호출(`deploy run <이름>`)이 잉여 인수로 먼저 거부돼 경고가 닿지 않는다.
deployCommand.hook("preSubcommand", async () => {
  await warnLegacyDeployTargets();
});
deployCommand.addCommand(runCommand);
deployCommand.addCommand(artifactsCommand);
deployCommand.addCommand(serverGroupsCommand);
deployCommand.addCommand(scenariosCommand);
deployCommand.addCommand(historiesCommand);
deployCommand.addCommand(binaryGroupsCommand);
deployCommand.addCommand(binariesCommand);
deployCommand.addCommand(uploadCommand);
deployCommand.addCommand(downloadCommand);

program.addCommand(deployCommand);

// instance 커맨드 그룹
const instanceCommand = new Command("instance")
  .description("Compute 인스턴스 관련 명령")
  .addHelpText("after", instanceAgentWorkflow);
instanceCommand.addCommand(listCommand);
instanceCommand.addCommand(flavorsCommand);
instanceCommand.addCommand(availabilityZonesCommand);
instanceCommand.addCommand(getCommand);
instanceCommand.addCommand(createCommand);
instanceCommand.addCommand(deleteCommand);
instanceCommand.addCommand(startCommand);
instanceCommand.addCommand(stopCommand);
instanceCommand.addCommand(rebootCommand);
instanceCommand.addCommand(resizeCommand);
instanceCommand.addCommand(resizeConfirmCommand);
instanceCommand.addCommand(resizeRevertCommand);
instanceCommand.addCommand(imagesCommand);
instanceCommand.addCommand(keypairsCommand);
instanceCommand.addCommand(keypairCommand);
instanceCommand.addCommand(instanceVolumeCommand); // instance volume attach/detach
instanceCommand.addCommand(volumesCommand);        // instance volumes
instanceCommand.addCommand(instanceSecurityGroupCommand); // instance security-group add/remove

program.addCommand(instanceCommand);

// network 커맨드 그룹
const networkCommand = new Command("network")
  .description("VPC·서브넷 조회와 보안그룹 관리")
  .addHelpText("after", networkAgentWorkflow);
networkCommand.addCommand(networkListCommand);
networkCommand.addCommand(subnetCommand);
networkCommand.addCommand(securityGroupCommand);

program.addCommand(networkCommand);

// volume 커맨드 그룹
const volumeCommand = new Command("volume")
  .description("Block Storage 볼륨 관련 명령")
  .addHelpText("after", volumeAgentWorkflow);
volumeCommand.addCommand(volumeListCommand);
volumeCommand.addCommand(volumeGetCommand);
volumeCommand.addCommand(volumeCreateCommand);
volumeCommand.addCommand(volumeAttachCommand);
volumeCommand.addCommand(volumeDetachCommand);
volumeCommand.addCommand(volumeDeleteCommand);

program.addCommand(volumeCommand);

// floatingip 커맨드 그룹
const floatingipCommand = new Command("floatingip").description(
  "Floating IP(인스턴스 공인 IP) 관리",
).addHelpText("after", floatingIpAgentWorkflow);
floatingipCommand.addCommand(fipListCommand);
floatingipCommand.addCommand(fipCreateCommand);
floatingipCommand.addCommand(fipDeleteCommand);

program.addCommand(floatingipCommand);

// loadbalancer 커맨드 그룹
const loadbalancerCommand = new Command("loadbalancer")
  .description("Load Balancer·리스너·풀·L7·인증서·IP ACL 조회·관리")
  .addHelpText("after", loadbalancerAgentWorkflow);
loadbalancerCommand.addCommand(loadBalancerListCommand);
loadbalancerCommand.addCommand(loadBalancerGetCommand);
loadbalancerCommand.addCommand(loadBalancerIpAclCommand);
loadbalancerCommand.addCommand(loadBalancerSetIpAclCommand);
loadbalancerCommand.addCommand(loadBalancerClearIpAclCommand);
loadbalancerCommand.addCommand(loadBalancerListenerCommand);
loadbalancerCommand.addCommand(loadBalancerPoolCommand);
loadbalancerCommand.addCommand(loadBalancerHealthMonitorCommand);
loadbalancerCommand.addCommand(loadBalancerL7PolicyCommand);
loadbalancerCommand.addCommand(loadBalancerCertificateCommand);

program.addCommand(loadbalancerCommand);

// privatedns 커맨드 그룹
const privatednsCommand = new Command("privatedns")
  .description("Private DNS zone·레코드 세트 조회·관리")
  .addHelpText("after", privatednsAgentWorkflow);
privatednsCommand.addCommand(privateDnsZoneCommand);
privatednsCommand.addCommand(privateDnsRecordCommand);

program.addCommand(privatednsCommand);

// ncr 커맨드 그룹
const ncrCommand = new Command("ncr")
  .description("NHN Container Registry 관련 명령")
  .addHelpText("after", ncrAgentWorkflow);
ncrCommand.addCommand(ncrListCommand);
ncrCommand.addCommand(ncrLoginCommand);
ncrCommand.addCommand(ncrGetCommand);
ncrCommand.addCommand(ncrImagesCommand);
ncrCommand.addCommand(ncrTagsCommand);

program.addCommand(ncrCommand);

// nks 커맨드 그룹
const nksCommand = new Command("nks")
  .description("NHN Kubernetes Service 관련 명령")
  .addHelpText("after", nksAgentWorkflow);
nksCommand.addCommand(nksSupportsCommand);
nksCommand.addCommand(nksClusterCommand);
nksCommand.addCommand(nksNodegroupCommand);
nksCommand.addCommand(nksAddonTypeCommand);
nksCommand.addCommand(nksAddonCommand);

program.addCommand(nksCommand);

// ncs 커맨드 그룹
const ncsCommand = new Command("ncs")
  .description("NHN Container Service 관련 명령")
  .addHelpText("after", ncsAgentWorkflow);
ncsCommand.addCommand(ncsTemplateCommand);
ncsCommand.addCommand(ncsWorkloadCommand);
ncsCommand.addCommand(ncsMalwareCommand);

program.addCommand(ncsCommand);

// API Gateway 커맨드 그룹
const apiGatewayCommand = new Command("apigateway")
  .description("NHN API Gateway 조회 명령");
apiGatewayCommand.addCommand(apiGatewayServiceCommand);
apiGatewayCommand.addCommand(apiGatewayResourceCommand);
apiGatewayCommand.addCommand(apiGatewayStageCommand);

program.addCommand(apiGatewayCommand);

// Secure Key Manager 커맨드 그룹
const skmCommand = new Command("skm")
  .description("NHN Secure Key Manager 키 저장소·키 관리와 기밀 데이터·암복호화·서명 명령");
skmCommand.addCommand(skmConfirmCommand);
skmCommand.addCommand(skmKeystoreCommand);
skmCommand.addCommand(skmKeyCommand);
skmCommand.addCommand(skmSecretCommand);
skmCommand.addCommand(skmSymmetricKeyCommand);
skmCommand.addCommand(skmAsymmetricKeyCommand);

program.addCommand(skmCommand);

// RDS for MySQL 커맨드 그룹
const rdsMysqlCommand = new Command("rds-mysql")
  .description("NHN Cloud RDS for MySQL DB 인스턴스·스키마·사용자·파라미터 그룹·바이너리 로그·스토리지·백업·고가용성 조회와 변경, 사양·서브넷 조회 명령");
rdsMysqlCommand.addCommand(rdsMysqlInstanceCommand);
rdsMysqlCommand.addCommand(rdsMysqlSchemaCommand);
rdsMysqlCommand.addCommand(rdsMysqlUserCommand);
rdsMysqlCommand.addCommand(rdsMysqlJobCommand);
rdsMysqlCommand.addCommand(rdsMysqlParameterGroupCommand);
rdsMysqlCommand.addCommand(rdsMysqlBinlogCommand);
rdsMysqlCommand.addCommand(rdsMysqlStorageCommand);
rdsMysqlCommand.addCommand(rdsMysqlBackupInfoCommand);
rdsMysqlCommand.addCommand(rdsMysqlBackupCommand);
rdsMysqlCommand.addCommand(rdsMysqlRestoreCommand);
rdsMysqlCommand.addCommand(rdsMysqlCertificateCommand);
rdsMysqlCommand.addCommand(rdsMysqlLogFileCommand);
rdsMysqlCommand.addCommand(rdsMysqlHaCommand);
rdsMysqlCommand.addCommand(rdsMysqlDbSecurityGroupCommand);
rdsMysqlCommand.addCommand(rdsMysqlUserGroupCommand);
rdsMysqlCommand.addCommand(rdsMysqlNotificationGroupCommand);
rdsMysqlCommand.addCommand(rdsMysqlMetricCommand);
rdsMysqlCommand.addCommand(rdsMysqlEventCommand);
rdsMysqlCommand.addCommand(rdsMysqlEventSubscriptionCommand);
rdsMysqlCommand.addCommand(rdsMysqlFlavorCommand);
rdsMysqlCommand.addCommand(rdsMysqlDbVersionCommand);
rdsMysqlCommand.addCommand(rdsMysqlSubnetCommand);
rdsMysqlCommand.addCommand(rdsMysqlAvailabilityZoneCommand);
rdsMysqlCommand.addCommand(rdsMysqlProjectCommand);

program.addCommand(rdsMysqlCommand);

// DNS Plus 커맨드 그룹
const dnsplusCommand = new Command("dnsplus")
  .description("NHN Cloud DNS Plus 존·레코드 세트 명령");
dnsplusCommand.addCommand(dnsplusZoneCommand);
dnsplusCommand.addCommand(dnsplusRecordsetCommand);

program.addCommand(dnsplusCommand);

// Pipeline 커맨드 그룹
const pipelineCommand = new Command("pipeline")
  .description("Pipeline 수동 실행");
pipelineCommand.addCommand(pipelineExecuteCommand);

program.addCommand(pipelineCommand);
program.addCommand(skillsCommand);
program.addCommand(doctorCommand);
program.addCommand(createCommandsCommand(program));

configureCommanderExitCodes(program);
configureGlobalOptionsHelp(program);

program.parseAsync().catch((err: unknown) => {
  if (err instanceof CommanderError) {
    process.exit(err.exitCode);
  }

  // 오류 메시지에는 서버 응답과 파일 내용이 그대로 실린다. 출력 관문 한 곳에서 정제해
  // 호출부마다 감싸지 않아도 ANSI escape 가 터미널에 닿지 않게 한다.
  const message = sanitizeMultilineForTerminal(
    err instanceof Error ? err.message : String(err),
  );
  const exitCode = err instanceof NhnCloudCliError ? err.exitCode : 1;
  process.stderr.write(chalk.red(`오류: ${message}`) + "\n");
  process.exit(exitCode);
});
