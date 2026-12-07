/**
 * Pipeline 수동 실행 응답 body (Pipeline API v1.1).
 * 공식 문서에 필드 타입이 없어 후속 자동화가 쓰는 lastExecutionId 만 필수로 본다.
 */
export interface PipelineExecuteResult {
  appkey?: string;
  region?: string;
  pipelineName?: string;
  reason?: unknown;
  lastExecutionId: string;
}

/**
 * 응답 body 를 실행 결과로 바꾼다. lastExecutionId 가 없으면 undefined 다.
 * 공식 예시는 자리표시 문자열뿐이라 숫자로 와도 받고, 출력이 같도록 문자열로 맞춘다.
 */
export function toPipelineExecuteResult(value: unknown): PipelineExecuteResult | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const record = value as Record<string, unknown>;
  const id = record.lastExecutionId;
  let lastExecutionId: string | undefined;
  if (typeof id === "string" && id.length > 0) lastExecutionId = id;
  else if (typeof id === "number" && Number.isFinite(id)) lastExecutionId = String(id);
  if (lastExecutionId === undefined) return undefined;
  return { ...record, lastExecutionId } as PipelineExecuteResult;
}
