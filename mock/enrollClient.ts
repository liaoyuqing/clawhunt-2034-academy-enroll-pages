// 报名接口的 mock 实现。
// 对接点：真实后端上线后，把 createMockEnrollClient 换成基于 wx.request 的实现，
// 保持 submitEnrollment 的入参/出参不变即可，页面无需改动。

import type { EnrollRequestPayload, EnrollResponse } from '../logic/types';
import { fetchSessionDetail, fetchRegistrant } from './sessionClient';

export interface EnrollCall {
  idempotencyKey: string;
  payload: EnrollRequestPayload;
}

export interface MockEnrollClient {
  /** 提交报名；同一个 idempotencyKey 重复调用只产生一次「已受理」结果。 */
  submitEnrollment(call: EnrollCall): Promise<EnrollResponse>;
  /** 实际收到的请求次数，用于测试与页面日志。 */
  callCount(): number;
  /** 收到的请求明细，断言 idempotencyKey 是否一致时使用。 */
  calls(): EnrollCall[];
}

/** 场景开关：确认页演示与结果页演示分别走不同分支。 */
export type MockScenario =
  | 'registered'
  | 'waitlisted'
  | 'pending_review'
  | 'failed_quota_full'
  | 'failed_closed';

const SCENARIO_RESPONSE: Record<MockScenario, EnrollResponse> = {
  registered: {
    registration_id: 'reg-7d21c8',
    registration_state: 'registered',
    signup_state: 'ok',
    waitlist_position: null,
    trace_id: null,
  },
  waitlisted: {
    registration_id: 'reg-7d21c9',
    registration_state: 'waitlisted',
    signup_state: 'ok',
    waitlist_position: 3,
    trace_id: null,
  },
  pending_review: {
    registration_id: 'reg-7d21ca',
    registration_state: 'pending_review',
    signup_state: 'ok',
    waitlist_position: null,
    trace_id: null,
  },
  failed_quota_full: {
    registration_id: 'reg-7d21cb',
    registration_state: 'failed',
    signup_state: 'quota_full',
    waitlist_position: null,
    trace_id: 'tr-quota-0912',
  },
  failed_closed: {
    registration_id: 'reg-7d21cc',
    registration_state: 'failed',
    signup_state: 'signup_closed',
    waitlist_position: null,
    trace_id: 'tr-closed-0913',
  },
};

export function createMockEnrollClient(options: {
  scenario: MockScenario;
  latencyMs?: number;
}): MockEnrollClient {
  const received: EnrollCall[] = [];
  const settled = new Map<string, EnrollResponse>();
  const latency = options.latencyMs ?? 600;

  return {
    async submitEnrollment(call: EnrollCall): Promise<EnrollResponse> {
      received.push({ idempotencyKey: call.idempotencyKey, payload: { ...call.payload } });
      const cached = settled.get(call.idempotencyKey);
      if (cached) {
        // 服务端幂等：同 key 直接重放首次结果，不产生第二次业务写入。
        return cached;
      }
      await new Promise<void>((resolve) => {
        setTimeout(resolve, latency);
      });
      const response = SCENARIO_RESPONSE[options.scenario];
      settled.set(call.idempotencyKey, response);
      return response;
    },
    callCount(): number {
      return received.length;
    },
    calls(): EnrollCall[] {
      return received.map((item) => ({ idempotencyKey: item.idempotencyKey, payload: { ...item.payload } }));
    },
  };
}

export { fetchSessionDetail, fetchRegistrant };
