// 课期详情与报名人信息的 mock 读取层。
// 对接点：真实接口 GET /academy/sessions/{id} 与 GET /members/me/profile 上线后替换本文件。

import type { CourseSession, Registrant } from '../logic/types';
import { GUEST_REGISTRANT, MEMBER_REGISTRANT, sessionById } from './fixtures';

export interface SessionQuery {
  courseId: string;
  /** visitor=非会员（只可见手机号后 4 位），member=会员。 */
  viewer?: 'member' | 'visitor';
}

export async function fetchSessionDetail(query: SessionQuery): Promise<CourseSession> {
  return sessionById(query.courseId);
}

export async function fetchRegistrant(viewer: 'member' | 'visitor'): Promise<Registrant> {
  return viewer === 'member' ? MEMBER_REGISTRANT : GUEST_REGISTRANT;
}
