// 提交闸门：把「能否提交」与「同时只有一次请求」这两件事集中在一个可测试的纯逻辑里。
// 页面只读它的状态渲染按钮，不在页面里散落 if 判断。

export interface SubmitGuardState {
  /** 用户是否已勾选同意《学员须知》。 */
  termsAccepted: boolean;
  /** 是否已经有请求在途。 */
  submitting: boolean;
  /** 本次进入页面后是否已成功提交过（成功后不再允许重复提交）。 */
  submitted: boolean;
}

export function createGuardState(termsAccepted = false): SubmitGuardState {
  return { termsAccepted, submitting: false, submitted: false };
}

/** 按钮是否可点：未勾选须知、请求在途、已提交成功，三者任一成立都不可点。 */
export function canSubmit(state: SubmitGuardState): boolean {
  return state.termsAccepted && !state.submitting && !state.submitted;
}

export interface SubmitOutcome<T> {
  /** 是否真的发起了请求（false 表示被闸门拦下，调用方不应产生任何请求）。 */
  dispatched: boolean;
  /** 被拦下的原因，供日志与断言使用。 */
  blockedReason: 'terms_not_accepted' | 'in_flight' | 'already_submitted' | null;
  /** 实际请求的幂等键；dispatched=false 时为 null。 */
  idempotencyKey: string | null;
  result: T | null;
}

/**
 * 单飞提交：同样的 key 在状态未复位前最多只调用一次 sender。
 * 页面把 this.data 里的 guard 传进来，函数内部直接改 guard 字段，保证状态与视图同步。
 */
export async function runGuardedSubmit<T>(
  state: SubmitGuardState,
  idempotencyKey: string,
  sender: (key: string) => Promise<T>,
): Promise<SubmitOutcome<T>> {
  if (state.submitted) {
    return { dispatched: false, blockedReason: 'already_submitted', idempotencyKey: null, result: null };
  }
  if (state.submitting) {
    return { dispatched: false, blockedReason: 'in_flight', idempotencyKey: null, result: null };
  }
  if (!state.termsAccepted) {
    return { dispatched: false, blockedReason: 'terms_not_accepted', idempotencyKey: null, result: null };
  }
  state.submitting = true;
  try {
    const result = await sender(idempotencyKey);
    state.submitted = true;
    return { dispatched: true, blockedReason: null, idempotencyKey, result };
  } finally {
    state.submitting = false;
  }
}
