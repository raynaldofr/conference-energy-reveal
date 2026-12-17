export type SessionStatus = 'live' | 'paused' | 'revealed';
export type LogoType = 'preset' | 'custom';
export type LogoPreset = 'crest' | 'nexus' | 'horizon';
export type ActiveTab = 'transmit' | 'stage' | 'leaderboard';

export type EnergyColorId = 'gold' | 'cyan' | 'crimson' | 'emerald' | 'amber';

export interface ConferenceSession {
  sessionId: string;
  hostUid: string;
  hostName: string;
  eventTitle: string;
  eventSubtitle: string;
  rewardTitle: string;
  targetEnergy: number;
  roundNumber: number;
  status: SessionStatus;
  logoType: LogoType;
  logoPreset: LogoPreset;
  logoCustomUrl: string;
  logoLabel: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommitteeMemberDoc {
  email: string;
  addedBy: string;
  createdAt: string;
}

export interface ConferenceParticipant {
  participantId: string;
  ownerId: string;
  roundNumber: number;
  realName: string;
  organization: string;
  avatarInitials: string;
  energySent: number;
  clickCount: number;
  burstCount: number;
  joinedAt: string;
  lastActiveAt: string;
}

export interface EnergyPulse {
  pulseId: string;
  ownerId: string;
  roundNumber: number;
  senderName: string;
  amount: number;
  createdAt: string;
}

export interface ParticipantPrivateProfile {
  ownerId: string;
  email: string;
  realName: string;
  organization: string;
  updatedAt: string;
}

export interface RankedParticipant extends ConferenceParticipant {
  rank: number;
  sharePercent: number;
}
