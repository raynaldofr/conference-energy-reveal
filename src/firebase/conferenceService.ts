import { User } from 'firebase/auth';
import {
  Unsubscribe,
  collection,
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
  ConferenceParticipant,
  ConferenceSession,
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
  return cleaned.length > 0 ? cleaned : 'Peserta Conference';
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
  if (tokens.length === 0) return 'PC';
  if (tokens.length === 1) {
    return tokens[0].slice(0, 2).toUpperCase();
  }
  return (tokens[0][0] + tokens[tokens.length - 1][0]).toUpperCase();
}

export function buildParticipantDocId(roundNumber: number, uid: string): string {
  return `r${roundNumber}_${uid}`;
}

export const ORGANIZER_ADMIN_EMAIL = 'reimundoraynaldo@gmail.com';

export function canManageSession(
  user: User | null | undefined,
  session: ConferenceSession | null
): boolean {
  if (!user) return false;
  if (user.emailVerified && user.email?.toLowerCase() === ORGANIZER_ADMIN_EMAIL) {
    return true;
  }
  if (!session) return true;
  return session.hostUid === user.uid;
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
      onData(pulses.slice(0, 24));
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
}): Promise<void> {
  if (!db) return;
  const { user, roundNumber } = params;
  const delta = Math.max(1, Math.min(MAX_DELTA_PER_FLUSH, Math.floor(params.energyDelta)));
  const realName = sanitizeRealName(params.realName || user.displayName);
  const organization = sanitizeOrganization(params.organization);
  const avatarInitials = computeInitials(realName);
  const participantId = buildParticipantDocId(roundNumber, user.uid);
  const participantRef = doc(db, 'confParticipants', participantId);

  const randSuffix = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 6) || 'e1';
  const pulseId = `p${roundNumber}_${Date.now()}_${randSuffix}`;
  const pulseRef = doc(db, 'confEnergyPulses', pulseId);
  const now = new Date().toISOString();

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(participantRef);
      let appliedDelta = delta;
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
        tx.update(participantRef, {
          realName,
          organization,
          avatarInitials,
          energySent: prev.energySent + allowedDelta,
          clickCount: prev.clickCount + allowedDelta,
          burstCount: prev.burstCount + 1,
          lastActiveAt: now,
        });
      }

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
        const maxDim = 220;
        let width = img.naturalWidth || 220;
        let height = img.naturalHeight || 220;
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

        let dataUrl = canvas.toDataURL('image/webp', 0.84);
        if (!dataUrl.startsWith('data:image/webp') || dataUrl.length > MAX_CUSTOM_LOGO_LENGTH) {
          dataUrl = canvas.toDataURL('image/webp', 0.68);
        }
        if (!dataUrl.startsWith('data:image/webp') || dataUrl.length > MAX_CUSTOM_LOGO_LENGTH) {
          dataUrl = canvas.toDataURL('image/png');
        }
        if (dataUrl.length > MAX_CUSTOM_LOGO_LENGTH) {
          reject(
            new Error('Ukuran gambar terlalu kompleks. Gunakan gambar PNG/WebP transparan yang lebih ringkas.')
          );
          return;
        }
        resolve(dataUrl);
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
