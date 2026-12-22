import { WeddingMember } from '../services/auth';

// 'joined' once anyone other than this account is on the wedding. The
// invite button only makes sense while it's 'waiting'.
export type PartnerStatus = 'joined' | 'waiting';

export function partnerStatus(members: WeddingMember[], userId: string): PartnerStatus {
  return members.some((m) => m.userId !== userId) ? 'joined' : 'waiting';
}
