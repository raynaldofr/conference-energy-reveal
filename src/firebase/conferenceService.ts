import { User } from 'firebase/auth';
import {
  Unsubscribe,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  CommitteeMemberDoc,
  ConferenceParticipant,
  ConferenceSession,
  EnergyColorId,
  EnergyPulse,
  LogoPreset,
  LogoType,
  ParticipantPrivateProfile,
  SessionStatus,
} from '../types/conference';
import { OperationType, db, handleFirestoreError } from './firebase';

export const MAIN_SESSION_ID = 'main';
export const MAX_DELTA_PER_FLUSH = 50;
export const MAX_CUSTOM_LOGO_LENGTH = 32768;
export const ORGANIZER_ADMIN_EMAIL = 'reimundoraynaldo@gmail.com';

export interface EnergyColorOption {
  id: EnergyColorId;
  codeIdx: number;
  label: string;
  coreHex: string;
  primaryHex: string;
  secondaryHex: string;
  glowRgba: string;
}

export const ENERGY_COLOR_OPTIONS: EnergyColorOption[] = [
  {
    id: 'gold',
    codeIdx: 0,
    label: 'Fajar Emas',
    coreHex: '#FFFDF0',
    primaryHex: '#FFD000',
    secondaryHex: '#FF7B00',
    glowRgba: 'rgba(255, 208, 0, 0.52)',
  },
  {
    id: 'cyan',
    codeIdx: 1,
    label: 'Quantum Biru',
    coreHex: '#F0FCFF',
    primaryHex: '#00F0FF',
    secondaryHex: '#0066FF',
    glowRgba: 'rgba(0, 240, 255, 0.52)',
  },
  {
    id: 'crimson',
    codeIdx: 2,
    label: 'Merah Tegal',
    coreHex: '#FFF0F4',
    primaryHex: '#FF2452',
    secondaryHex: '#FF6A00',
    glowRgba: 'rgba(255, 36, 82, 0.52)',
  },
  {
    id: 'emerald',
    codeIdx: 3,
    label: 'Emerald',
    coreHex: '#EEFFF8',
    primaryHex: '#12F7A8',
    secondaryHex: '#00C2FF',
    glowRgba: 'rgba(18, 247, 168, 0.5)',
  },
  {
    id: 'amber',
    codeIdx: 4,
    label: 'Sunset Blaze',
    coreHex: '#FFF8EB',
    primaryHex: '#FF9500',
    secondaryHex: '#FF2E63',
    glowRgba: 'rgba(255, 149, 0, 0.52)',
  },
];

export const ENERGY_EMOTE_OPTIONS: string[] = [
  '⚡',
  '🔥',
  '🚀',
  '🏆',
  '💎',
  '✨',
  '❤️',
  '🙌',
];

export function getEnergyColorOption(id: EnergyColorId): EnergyColorOption {
  return ENERGY_COLOR_OPTIONS.find((c) => c.id === id) || ENERGY_COLOR_OPTIONS[0];
}

/**
 * Encodes (roundNumber, burstCount, colorIdx, emoteIdx, uidLower) deterministically
 * into pulseId so at most 1 pulse document can be created per participant burst,
 * while remaining 100% compatible with ^p[0-9]+_[0-9]+_[a-z0-9]+$ (<= 64 chars).
 */
export function buildEncodedPulseId(
  roundNumber: number,
  burstCount: number,
  uid: string,
  colorId: EnergyColorId,
  emote: string
): string {
  const colorOpt = getEnergyColorOption(colorId);
  const emoteIdx = Math.max(0, ENERGY_EMOTE_OPTIONS.indexOf(emote));
  return `p${roundNumber}_${burstCount}_c${colorOpt.codeIdx}e${emoteIdx}_${uid.toLowerCase()}`;
}

export function decodePulseVisuals(pulseId: string): {
  colorOption: EnergyColorOption;
  emote: string;
} {
  const match = pulseId.match(/_c([0-4])e([0-7])(?:_|[a-z0-9])/);
  if (!match) {
    return {
      colorOption: ENERGY_COLOR_OPTIONS[0],
      emote: '⚡',
    };
  }
  const cIdx = Number(match[1]);
  const eIdx = Number(match[2]);
  return {
    colorOption: ENERGY_COLOR_OPTIONS[cIdx] || ENERGY_COLOR_OPTIONS[0],
    emote: ENERGY_EMOTE_OPTIONS[eIdx] || '⚡',
  };
}

export const DEFAULT_SESSION_TEMPLATE: Omit<
  ConferenceSession,
  'hostUid' | 'hostName' | 'createdAt' | 'updatedAt'
> = {
  sessionId: MAIN_SESSION_ID,
  eventTitle: 'BRAND NEW DAY — CAC TEGAL',
  eventSubtitle: 'Satukan energi seluruh peserta untuk menyalakan emblem kebanggaan ASO Tegal 52!',
  rewardTitle: 'Special Reward — Top Power Contributor CAC Tegal',
  targetEnergy: 520,
  roundNumber: 1,
  status: 'live',
  logoType: 'preset',
  logoPreset: 'crest',
  logoCustomUrl: '',
  logoLabel: 'TEAM TEGAL 52 • MAKE HISTORY',
};

export function sanitizeRealName(rawName: string | null | undefined): string {
  const cleaned = (rawName || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  return cleaned.length > 0 ? cleaned : 'Peserta CAC Tegal';
}

export function sanitizeOrganization(rawOrg: string | null | undefined): string {
  return (rawOrg || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

export function computeInitials(name: string): string {
  const tokens = sanitizeRealName(name)
    .split(' ')
    .map((part) => part.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean);
  if (tokens.length === 0) return 'CT';
  if (tokens.length === 1) {
    return tokens[0].slice(0, 2).toUpperCase();
  }
  return (tokens[0][0] + tokens[tokens.length - 1][0]).toUpperCase();
}

export function buildParticipantDocId(roundNumber: number, uid: string): string {
  return `r${roundNumber}_${uid}`;
}

export function isPrimaryOrganizerAdmin(user: User | null | undefined): boolean {
  if (!user || !user.email) return false;
  return user.emailVerified && user.email.toLowerCase() === ORGANIZER_ADMIN_EMAIL;
}

/**
 * Subscribes to the caller's own committee capability doc (/confCommittee/{myEmail}).
 * Never reads or enumerates other users' emails.
 */
export function subscribeToMyCommitteeAccess(
  user: User,
  onResult: (isCommittee: boolean) => void
): Unsubscribe {
  if (isPrimaryOrganizerAdmin(user)) {
    onResult(true);
    return () => {};
  }
  if (!db || !user.emailVerified || !user.email) {
    onResult(false);
    return () => {};
  }
  const emailKey = user.email.trim().toLowerCase();
  const ref = doc(db, 'confCommittee', emailKey);
  return onSnapshot(
    ref,
    (snap) => {
      onResult(snap.exists());
    },
    () => {
      // Gracefully fall back to non-committee if confCommittee rules are not yet published
      onResult(false);
    }
  );
}

/**
 * Primary Admin ONLY (reimundoraynaldo@gmail.com): subscribes to full list of added committee emails.
 */
export function subscribeToCommitteeRoster(
  user: User,
  onData: (members: CommitteeMemberDoc[]) => void,
  onRulesNeedsUpdate?: () => void
): Unsubscribe {
  if (!db || !isPrimaryOrganizerAdmin(user)) {
    onData([]);
    return () => {};
  }
  return onSnapshot(
    collection(db, 'confCommittee'),
    (snap) => {
      const list: CommitteeMemberDoc[] = [];
      snap.forEach((d) => {
        list.push(d.data() as CommitteeMemberDoc);
      });
      list.sort((a, b) => a.email.localeCompare(b.email));
      onData(list);
    },
    () => {
      onRulesNeedsUpdate?.();
    }
  );
}

export async function addCommitteeMemberEmail(
  adminUser: User,
  rawEmail: string
): Promise<void> {
  if (!db || !isPrimaryOrganizerAdmin(adminUser)) {
    throw new Error('Hanya Admin Utama yang dapat menambahkan email panitia.');
  }
  const cleanEmail = rawEmail.trim().toLowerCase();
  if (
    cleanEmail.length < 5 ||
    cleanEmail.length > 160 ||
    !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(cleanEmail)
  ) {
    throw new Error('Format alamat email panitia tidak valid.');
  }
  if (cleanEmail === ORGANIZER_ADMIN_EMAIL) {
    throw new Error('Email ini sudah menjadi Admin Utama secara permanen.');
  }

  const ref = doc(db, 'confCommittee', cleanEmail);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      return;
    }
    const payload: CommitteeMemberDoc = {
      email: cleanEmail,
      addedBy: ORGANIZER_ADMIN_EMAIL,
      createdAt: new Date().toISOString(),
    };
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `confCommittee/${cleanEmail}`);
  }
}

export async function removeCommitteeMemberEmail(
  adminUser: User,
  targetEmail: string
): Promise<void> {
  if (!db || !isPrimaryOrganizerAdmin(adminUser)) {
    throw new Error('Hanya Admin Utama yang dapat menghapus akses panitia.');
  }
  const cleanEmail = targetEmail.trim().toLowerCase();
  const ref = doc(db, 'confCommittee', cleanEmail);
  try {
    await deleteDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `confCommittee/${cleanEmail}`);
  }
}

export async function ensureMainSessionInitialized(
  user: User
): Promise<ConferenceSession | null> {
  if (!db) return null;
  const sessionRef = doc(db, 'confSessions', MAIN_SESSION_ID);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(sessionRef);
      if (snap.exists()) {
        return snap.data() as ConferenceSession;
      }

      const now = new Date().toISOString();
      const initialSession: ConferenceSession = {
        ...DEFAULT_SESSION_TEMPLATE,
        hostUid: user.uid,
        hostName: sanitizeRealName(user.displayName),
        createdAt: now,
        updatedAt: now,
      };
      tx.set(sessionRef, initialSession);
      return initialSession;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `confSessions/${MAIN_SESSION_ID}`);
  }
}

export function subscribeToMainSession(
  onData: (session: ConferenceSession | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db) return () => {};
  const sessionRef = doc(db, 'confSessions', MAIN_SESSION_ID);
  return onSnapshot(
    sessionRef,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(snap.data() as ConferenceSession);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, `confSessions/${MAIN_SESSION_ID}`);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToRoundParticipants(
  roundNumber: number,
  onData: (participants: ConferenceParticipant[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db) return () => {};
  const q = query(collection(db, 'confParticipants'), where('roundNumber', '==', roundNumber));
  return onSnapshot(
    q,
    (snap) => {
      const list: ConferenceParticipant[] = [];
      snap.forEach((d) => {
        list.push(d.data() as ConferenceParticipant);
      });
      list.sort((a, b) => {
        if (b.energySent !== a.energySent) return b.energySent - a.energySent;
        if (b.clickCount !== a.clickCount) return b.clickCount - a.clickCount;
        return a.joinedAt.localeCompare(b.joinedAt);
      });
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'confParticipants');
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToRoundPulses(
  roundNumber: number,
  onData: (pulses: EnergyPulse[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db) return () => {};
  const q = query(collection(db, 'confEnergyPulses'), where('roundNumber', '==', roundNumber));
  return onSnapshot(
    q,
    (snap) => {
      const pulses: EnergyPulse[] = [];
      snap.forEach((d) => {
        pulses.push(d.data() as EnergyPulse);
      });
      pulses.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(pulses.slice(0, 30));
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'confEnergyPulses');
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function getExistingPrivateProfile(
  user: User
): Promise<ParticipantPrivateProfile | null> {
  if (!db) return null;
  const profileRef = doc(db, 'confPrivateProfiles', user.uid);
  try {
    const snap = await getDoc(profileRef);
    return snap.exists() ? (snap.data() as ParticipantPrivateProfile) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `confPrivateProfiles/${user.uid}`);
  }
}

export async function syncPrivateProfile(
  user: User,
  realNameInput?: string,
  organizationInput?: string
): Promise<ParticipantPrivateProfile | null> {
  if (!db) return null;
  const profileRef = doc(db, 'confPrivateProfiles', user.uid);
  try {
    const existingSnap = await getDoc(profileRef);
    const existing = existingSnap.exists()
      ? (existingSnap.data() as ParticipantPrivateProfile)
      : null;

    const realName = sanitizeRealName(realNameInput ?? existing?.realName ?? user.displayName);
    const organization = sanitizeOrganization(
      organizationInput ?? existing?.organization ?? ''
    );
    const rawEmail = (user.email || existing?.email || 'peserta@conference.id')
      .trim()
      .slice(0, 160);
    const email = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(rawEmail)
      ? rawEmail
      : 'peserta@conference.id';
    const now = new Date().toISOString();

    const payload: ParticipantPrivateProfile = {
      ownerId: user.uid,
      email,
      realName,
      organization,
      updatedAt: now,
    };

    await setDoc(profileRef, payload);
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `confPrivateProfiles/${user.uid}`);
  }
}

export async function ensureParticipantRegisteredForRound(
  user: User,
  roundNumber: number,
  realNameInput: string,
  organizationInput: string
): Promise<void> {
  if (!db) return;
  const participantId = buildParticipantDocId(roundNumber, user.uid);
  const participantRef = doc(db, 'confParticipants', participantId);
  const realName = sanitizeRealName(realNameInput || user.displayName);
  const organization = sanitizeOrganization(organizationInput);
  const avatarInitials = computeInitials(realName);
  const now = new Date().toISOString();

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(participantRef);
      if (!snap.exists()) {
        const fresh: ConferenceParticipant = {
          participantId,
          ownerId: user.uid,
          roundNumber,
          realName,
          organization,
          avatarInitials,
          energySent: 0,
          clickCount: 0,
          burstCount: 0,
          joinedAt: now,
          lastActiveAt: now,
        };
        tx.set(participantRef, fresh);
      } else {
        tx.update(participantRef, {
          realName,
          organization,
          avatarInitials,
          lastActiveAt: now,
        });
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `confParticipants/${participantId}`);
  }
}

export async function transmitEnergyBatch(params: {
  user: User;
  roundNumber: number;
  realName: string;
  organization: string;
  energyDelta: number;
  clickDelta: number;
  colorId: EnergyColorId;
  emote: string;
}): Promise<void> {
  if (!db) return;
  const dbRef = db;
  const { user, roundNumber, colorId, emote } = params;
  const delta = Math.max(1, Math.min(MAX_DELTA_PER_FLUSH, Math.floor(params.energyDelta)));
  const realName = sanitizeRealName(params.realName || user.displayName);
  const organization = sanitizeOrganization(params.organization);
  const avatarInitials = computeInitials(realName);
  const participantId = buildParticipantDocId(roundNumber, user.uid);
  const participantRef = doc(dbRef, 'confParticipants', participantId);
  const now = new Date().toISOString();

  try {
    await runTransaction(dbRef, async (tx) => {
      const snap = await tx.get(participantRef);
      let appliedDelta = delta;
      let nextBurstCount = 1;

      if (!snap.exists()) {
        const created: ConferenceParticipant = {
          participantId,
          ownerId: user.uid,
          roundNumber,
          realName,
          organization,
          avatarInitials,
          energySent: delta,
          clickCount: delta,
          burstCount: 1,
          joinedAt: now,
          lastActiveAt: now,
        };
        tx.set(participantRef, created);
      } else {
        const prev = snap.data() as ConferenceParticipant;
        const allowedDelta = Math.min(delta, 1000000 - prev.energySent);
        if (allowedDelta <= 0) return;
        appliedDelta = allowedDelta;
        nextBurstCount = prev.burstCount + 1;
        tx.update(participantRef, {
          realName,
          organization,
          avatarInitials,
          energySent: prev.energySent + allowedDelta,
          clickCount: prev.clickCount + allowedDelta,
          burstCount: nextBurstCount,
          lastActiveAt: now,
        });
      }

      const pulseId = buildEncodedPulseId(
        roundNumber,
        nextBurstCount,
        user.uid,
        colorId,
        emote
      );
      const pulseRef = doc(dbRef, 'confEnergyPulses', pulseId);
      const pulse: EnergyPulse = {
        pulseId,
        ownerId: user.uid,
        roundNumber,
        senderName: realName,
        amount: appliedDelta,
        createdAt: now,
      };
      tx.set(pulseRef, pulse);
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `confParticipants/${participantId}`);
  }
}

export async function adminBoostEnergy(params: {
  user: User;
  roundNumber: number;
  amount: number;
  realName: string;
  organization?: string;
  colorId?: EnergyColorId;
  emote?: string;
}): Promise<void> {
  const total = Math.max(1, Math.min(2000, Math.floor(params.amount)));
  let remaining = total;
  while (remaining > 0) {
    const chunk = Math.min(MAX_DELTA_PER_FLUSH, remaining);
    await transmitEnergyBatch({
      user: params.user,
      roundNumber: params.roundNumber,
      realName: params.realName,
      organization: params.organization || 'Panitia CAC Tegal 52',
      energyDelta: chunk,
      clickDelta: chunk,
      colorId: params.colorId || 'gold',
      emote: params.emote || '⚡',
    });
    remaining -= chunk;
  }
}

export interface SessionSettingsUpdate {
  eventTitle: string;
  eventSubtitle: string;
  rewardTitle: string;
  targetEnergy: number;
  status: SessionStatus;
  logoType: LogoType;
  logoPreset: LogoPreset;
  logoCustomUrl: string;
  logoLabel: string;
}

export async function updateSessionConfiguration(
  updates: SessionSettingsUpdate
): Promise<void> {
  if (!db) return;
  const sessionRef = doc(db, 'confSessions', MAIN_SESSION_ID);
  const cleanTitle = updates.eventTitle.trim().slice(0, 80) || DEFAULT_SESSION_TEMPLATE.eventTitle;
  const cleanSubtitle = updates.eventSubtitle.trim().slice(0, 140);
  const cleanReward =
    updates.rewardTitle.trim().slice(0, 80) || DEFAULT_SESSION_TEMPLATE.rewardTitle;
  const cleanLabel = updates.logoLabel.trim().slice(0, 48) || DEFAULT_SESSION_TEMPLATE.logoLabel;
  const cleanTarget = Math.max(50, Math.min(1000000, Math.round(updates.targetEnergy)));
  const cleanLogoUrl =
    updates.logoType === 'custom'
      ? updates.logoCustomUrl.trim().slice(0, MAX_CUSTOM_LOGO_LENGTH)
      : '';

  try {
    await updateDoc(sessionRef, {
      eventTitle: cleanTitle,
      eventSubtitle: cleanSubtitle,
      rewardTitle: cleanReward,
      targetEnergy: cleanTarget,
      status: updates.status,
      logoType: cleanLogoUrl ? updates.logoType : 'preset',
      logoPreset: updates.logoPreset,
      logoCustomUrl: cleanLogoUrl,
      logoLabel: cleanLabel,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `confSessions/${MAIN_SESSION_ID}`);
  }
}

export async function startNextConferenceRound(currentRound: number): Promise<number> {
  if (!db) return currentRound;
  const sessionRef = doc(db, 'confSessions', MAIN_SESSION_ID);
  const nextRound = Math.min(9999, Math.max(1, currentRound + 1));
  try {
    await updateDoc(sessionRef, {
      roundNumber: nextRound,
      status: 'live',
      updatedAt: new Date().toISOString(),
    });
    return nextRound;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `confSessions/${MAIN_SESSION_ID}`);
  }
}

export async function resetFullConferenceSession(currentRound: number): Promise<number> {
  if (!db) return currentRound;
  const sessionRef = doc(db, 'confSessions', MAIN_SESSION_ID);
  const nextRound = Math.min(9999, Math.max(1, currentRound + 1));
  try {
    await updateDoc(sessionRef, {
      eventTitle: DEFAULT_SESSION_TEMPLATE.eventTitle,
      eventSubtitle: DEFAULT_SESSION_TEMPLATE.eventSubtitle,
      rewardTitle: DEFAULT_SESSION_TEMPLATE.rewardTitle,
      targetEnergy: DEFAULT_SESSION_TEMPLATE.targetEnergy,
      roundNumber: nextRound,
      status: 'live',
      logoType: DEFAULT_SESSION_TEMPLATE.logoType,
      logoPreset: DEFAULT_SESSION_TEMPLATE.logoPreset,
      logoCustomUrl: DEFAULT_SESSION_TEMPLATE.logoCustomUrl,
      logoLabel: DEFAULT_SESSION_TEMPLATE.logoLabel,
      updatedAt: new Date().toISOString(),
    });
    return nextRound;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `confSessions/${MAIN_SESSION_ID}`);
  }
}

export async function resizeLogoImageToDataUrl(file: File): Promise<string> {
  if (file.type === 'image/svg+xml' && file.size <= 20 * 1024) {
    const rawSvg = await file.text();
    const encoded = btoa(unescape(encodeURIComponent(rawSvg)));
    const dataUrl = `data:image/svg+xml;base64,${encoded}`;
    if (dataUrl.length <= MAX_CUSTOM_LOGO_LENGTH) return dataUrl;
  }

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar logo.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar logo tidak dikenali.'));
      img.onload = () => {
        const candidateDims = [180, 152, 128, 108];
        for (const maxDim of candidateDims) {
          let width = img.naturalWidth || maxDim;
          let height = img.naturalHeight || maxDim;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Gagal memproses kanvas logo.'));
            return;
          }
          ctx.clearRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          const pngUrl = canvas.toDataURL('image/png');
          if (pngUrl.length <= MAX_CUSTOM_LOGO_LENGTH) {
            resolve(pngUrl);
            return;
          }
        }

        reject(
          new Error(
            'Ukuran gambar terlalu kompleks. Gunakan gambar PNG transparan yang lebih ringkas.'
          )
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function exportLeaderboardToCsv(
  participants: ConferenceParticipant[],
  eventTitle: string,
  roundNumber: number
): void {
  const totalEnergy = participants.reduce((acc, p) => acc + p.energySent, 0);

  const headers = [
    'Peringkat',
    'Nama Asli Peserta',
    'Instansi / Divisi',
    'Total Energy Dikirim',
    'Total Klik',
    'Kontribusi (%)',
    'Waktu Aktif Terakhir',
  ];

  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = participants.map((p, idx) => {
    const share = totalEnergy > 0 ? ((p.energySent / totalEnergy) * 100).toFixed(2) : '0.00';
    const base = [
      idx + 1,
      p.realName,
      p.organization || '-',
      p.energySent,
      p.clickCount,
      `${share}%`,
      p.lastActiveAt,
    ];
    return base.map(escapeCell).join(',');
  });

  const csvContent = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const slug = eventTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  const link = document.createElement('a');
  link.href = url;
  link.download = `statistik-energi-${slug || 'conference'}-ronde-${roundNumber}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
