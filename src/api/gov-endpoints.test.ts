import { describe, expect, it } from "vitest";
import {
  endpointFor, keystoneIdentityUrl, ncrHost, instanceHost, imageHost,
  networkHost, blockStorageHost, nksHost, rdsMysqlHost, ncsHost, apigatewayHost, keyManagerHost, assertPrivateDnsRegion, pipelineHost,
} from "./endpoints.js";
import { EXIT_PARAM_ERROR } from "../utils/exit-codes.js";

describe("공공망 endpoint 선택", () => {
  it("기본값은 기존 일반망 주소를 유지한다", () => {
    expect(endpointFor("deploy")).toBe("https://api-deploy.nhncloudservice.com");
    expect(endpointFor("skm")).toBe("https://api-keymanager.nhncloudservice.com");
    expect(endpointFor("dnsplus")).toBe("https://dnsplus.api.nhncloudservice.com");
    expect(keystoneIdentityUrl()).toBe("https://api-identity-infrastructure.nhncloudservice.com/v2.0/tokens");
    expect(ncrHost("kr1")).toBe("kr1-ncr.api.nhncloudservice.com");
    expect(instanceHost("kr1")).toBe("kr1-api-instance-infrastructure.nhncloudservice.com");
    expect(rdsMysqlHost("jp1")).toBe("jp1-rds-mysql.api.nhncloudservice.com");
    expect(endpointFor("logncrash")).toBe("https://api-lncs-search.nhncloudservice.com");
    expect(endpointFor("logncrash-collector")).toBe("https://api-logncrash.nhncloudservice.com");
    expect(ncsHost("kr3")).toBe("kr3-ncs.api.nhncloudservice.com");
    expect(apigatewayHost("kr2")).toBe("kr2-apigateway.api.nhncloudservice.com");
    expect(keyManagerHost("jp1")).toBe("jp1-api-key-manager-infrastructure.nhncloudservice.com");
    expect(pipelineHost("kr1")).toBe("kr1-pipeline.api.nhncloudservice.com");
    expect(pipelineHost("kr3")).toBe("kr3-pipeline.api.nhncloudservice.com");
  });

  it("gov profile은 공식 공공망 주소를 사용한다", () => {
    expect(endpointFor("deploy", "gov")).toBe("https://api-tcd.gov-nhncloudservice.com");
    expect(endpointFor("skm", "gov")).toBe("https://api-keymanager.gov-nhncloudservice.com");
    expect(endpointFor("dnsplus", "gov")).toBe("https://dnsplus.api.gov-nhncloudservice.com");
    expect(keystoneIdentityUrl("gov")).toBe("https://api-identity-infrastructure.gov-nhncloudservice.com/v2.0/tokens");
    expect(ncrHost("kr1", "gov")).toBe("kr1-ncr.api.gov-nhncloudservice.com");
    expect(instanceHost("kr2", "gov")).toBe("kr2-api-instance-infrastructure.gov-nhncloudservice.com");
    expect(imageHost("kr2", "gov")).toBe("kr2-api-image-infrastructure.gov-nhncloudservice.com");
    expect(networkHost("kr2", "gov")).toBe("kr2-api-network-infrastructure.gov-nhncloudservice.com");
    expect(blockStorageHost("kr2", "gov")).toBe("kr2-api-block-storage-infrastructure.gov-nhncloudservice.com");
    expect(nksHost("kr1", "gov")).toBe("kr1-api-kubernetes-infrastructure.gov-nhncloudservice.com");
    expect(rdsMysqlHost("kr1", "gov")).toBe("kr1-rds-mysql.api.gov-nhncloudservice.com");
    expect(endpointFor("logncrash", "gov")).toBe("https://api-lncs-search.gov-nhncloudservice.com");
    expect(endpointFor("logncrash-collector", "gov")).toBe("https://api-logncrash.gov-nhncloudservice.com");
    expect(ncsHost("kr1", "gov")).toBe("kr1-ncs.api.gov-nhncloudservice.com");
    expect(apigatewayHost("kr1", "gov")).toBe("kr1-apigateway.api.gov-nhncloudservice.com");
    expect(keyManagerHost("kr2", "gov")).toBe("kr2-api-key-manager-infrastructure.gov-nhncloudservice.com");
    expect(pipelineHost("kr1", "gov")).toBe("kr1-pipeline.api.gov-nhncloudservice.com");
  });

  it("공식 문서에 없는 공공망 region과 서비스는 요청 전에 거부한다", () => {
    expect(() => ncrHost("kr2", "gov")).toThrow(expect.objectContaining({ exitCode: EXIT_PARAM_ERROR }));
    expect(() => instanceHost("kr3", "gov")).toThrow(expect.objectContaining({ exitCode: EXIT_PARAM_ERROR }));
    expect(() => rdsMysqlHost("kr2", "gov")).toThrow(expect.objectContaining({ exitCode: EXIT_PARAM_ERROR }));
    expect(() => ncsHost("kr3", "gov")).toThrow(expect.objectContaining({ exitCode: EXIT_PARAM_ERROR }));
    expect(() => apigatewayHost("kr2", "gov")).toThrow(expect.objectContaining({ exitCode: EXIT_PARAM_ERROR }));
    expect(() => apigatewayHost("kr3", "gov")).toThrow(expect.objectContaining({ exitCode: EXIT_PARAM_ERROR }));
    expect(() => pipelineHost("kr2")).toThrow(expect.objectContaining({ exitCode: EXIT_PARAM_ERROR }));
    expect(() => pipelineHost("kr3", "gov")).toThrow(expect.objectContaining({ exitCode: EXIT_PARAM_ERROR }));
    expect(() => keyManagerHost("kr3", "gov")).toThrow(expect.objectContaining({ exitCode: EXIT_PARAM_ERROR }));
    expect(() => keyManagerHost("us1")).toThrow(expect.objectContaining({ exitCode: EXIT_PARAM_ERROR }));
    expect(() => endpointFor("unknown", "gov")).toThrow();
  });
});

describe("Private DNS region 판정", () => {
  it("일반망은 kr1·kr2·kr3 만 통과시킨다", () => {
    for (const region of ["kr1", "kr2", "kr3"]) {
      expect(() => assertPrivateDnsRegion(region)).not.toThrow();
    }
    expect(() => assertPrivateDnsRegion("jp1")).toThrow(expect.objectContaining({
      exitCode: EXIT_PARAM_ERROR,
      message: expect.stringContaining("사용 가능한 region: kr1, kr2, kr3"),
    }));
  });

  it("공공망은 kr1 만 통과시킨다", () => {
    expect(() => assertPrivateDnsRegion("kr1", "gov")).not.toThrow();
    expect(() => assertPrivateDnsRegion("kr2", "gov")).toThrow(expect.objectContaining({
      exitCode: EXIT_PARAM_ERROR,
      message: expect.stringContaining("사용 가능한 region: kr1"),
    }));
  });
});
