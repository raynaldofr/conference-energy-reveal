import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CommitteeMemberDoc,
  ConferenceSession,
  LogoPreset,
  LogoType,
  SessionStatus,
} from '../types/conference';
import {
  DEFAULT_SESSION_TEMPLATE,
  ORGANIZER_ADMIN_EMAIL,
  SessionSettingsUpdate,
  addCommitteeMemberEmail,
  isPrimaryOrganizerAdmin,
  removeCommitteeMemberEmail,
  resetFullConferenceSession,
  resizeLogoImageToDataUrl,
  startNextConferenceRound,
  subscribeToCommitteeRoster,
  updateSessionConfiguration,
} from '../firebase/conferenceService';
import {
  StoredLocalFinaleVideo,
  VideoFitMode,
  VideoSlot,
  clearLocalVideoForSlot,
  formatBytesLabel,
  getLocalVideoForSlot,
  readDualVideoPrefs,
  saveDualVideoPrefs,
  saveLocalVideoForSlot,
} from '../utils/finaleVideoStore';

interface HostControlModalProps {
  user: User;
  session: ConferenceSession;
  showQrDock: boolean;
  onToggleQrDock: () => void;
  demo120Active: boolean;
  onToggleDemo120: () => void;
  onOpenLeaderboard?: () => void;
  onClose: () => void;
  onPreviewFinaleVideo?: (phase: 'finale' | 'loop') => void;
  onBoostEnergy?: (amount: number) => Promise<void>;
}

const TARGET_PRESETS = [260, 520, 1000, 2600, 5200, 10000];
const BOOST_PRESETS = [50, 100, 250, 500];

export const HostControlModal: React.FC<HostControlModalProps> = ({
  user,
  session,
  showQrDock,
  onToggleQrDock,
  demo120Active,
  onToggleDemo120,
  onOpenLeaderboard,
  onClose,
  onPreviewFinaleVideo,
  onBoostEnergy,
}) => {
  const [eventTitle, setEventTitle] = useState(session.eventTitle);
  const [eventSubtitle, setEventSubtitle] = useState(session.eventSubtitle);
  const [rewardTitle, setRewardTitle] = useState(session.rewardTitle);
  const [targetEnergy, setTargetEnergy] = useState(session.targetEnergy);
  const [status, setStatus] = useState<SessionStatus>(session.status);
  const [logoType, setLogoType] = useState<LogoType>(session.logoType);
  const [logoPreset, setLogoPreset] = useState<LogoPreset>(session.logoPreset);
  const [logoCustomUrl, setLogoCustomUrl] = useState(session.logoCustomUrl);
  const [logoLabel, setLogoLabel] = useState(session.logoLabel);

  // Dual Video Slots: 1) Video Finale Utama (1x), 2) Video Looping Akhir (continuous repeat)
  const [finaleVideoRecord, setFinaleVideoRecord] = useState<StoredLocalFinaleVideo | null>(null);
  const [finalePreviewUrl, setFinalePreviewUrl] = useState<string>('');
  const [loopVideoRecord, setLoopVideoRecord] = useState<StoredLocalFinaleVideo | null>(null);
  const [loopPreviewUrl, setLoopPreviewUrl] = useState<string>('');

  const [finaleUrlInput, setFinaleUrlInput] = useState<string>(
    () => readDualVideoPrefs().finaleUrl
  );
  const [loopUrlInput, setLoopUrlInput] = useState<string>(
    () => readDualVideoPrefs().loopUrl
  );
  const [fitMode, setFitMode] = useState<VideoFitMode>(
    () => readDualVideoPrefs().fitMode
  );
  const [muteLoopVideo, setMuteLoopVideo] = useState<boolean>(
    () => readDualVideoPrefs().muteLoopVideo
  );
  const [uploadingSlot, setUploadingSlot] = useState<VideoSlot | null>(null);
  const [isBoosting, setIsBoosting] = useState(false);
  const [boostNotice, setBoostNotice] = useState<string | null>(null);

  const [committeeList, setCommitteeList] = useState<CommitteeMemberDoc[]>([]);
  const [newCommitteeEmail, setNewCommitteeEmail] = useState('');
  const [isAddingEmail, setIsAddingEmail] = useState(false);
  const [committeeRulesNotice, setCommitteeRulesNotice] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [confirmReset, setConfirmReset] = useState<'none' | 'round' | 'full'>('none');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isPrimaryAdmin = isPrimaryOrganizerAdmin(user);

  // Load both stored local 4K videos from IndexedDB for preview
  useEffect(() => {
    const objUrls: string[] = [];
    Promise.all([getLocalVideoForSlot('finale'), getLocalVideoForSlot('loop')])
      .then(([finaleRec, loopRec]) => {
        if (finaleRec) {
          setFinaleVideoRecord(finaleRec);
          const u1 = URL.createObjectURL(finaleRec.blob);
          objUrls.push(u1);
          setFinalePreviewUrl(u1);
        }
        if (loopRec) {
          setLoopVideoRecord(loopRec);
          const u2 = URL.createObjectURL(loopRec.blob);
          objUrls.push(u2);
          setLoopPreviewUrl(u2);
        }
      })
      .catch(() => {});

    return () => {
      objUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  useEffect(() => {
    if (!isPrimaryAdmin) return;
    const unsub = subscribeToCommitteeRoster(
      user,
      (list) => {
        setCommitteeRulesNotice(false);
        setCommitteeList(list);
      },
      () => {
        setCommitteeRulesNotice(true);
      }
    );
    return () => unsub();
  }, [user, isPrimaryAdmin]);

  const handleVideoFileSelect = async (
    slot: VideoSlot,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSlot(slot);
    setErrorMsg(null);
    try {
      const saved = await saveLocalVideoForSlot(slot, file, fitMode);
      const nextUrl = URL.createObjectURL(saved.blob);
      if (slot === 'finale') {
        setFinaleVideoRecord(saved);
        if (finalePreviewUrl) URL.revokeObjectURL(finalePreviewUrl);
        setFinalePreviewUrl(nextUrl);
      } else {
        setLoopVideoRecord(saved);
        if (loopPreviewUrl) URL.revokeObjectURL(loopPreviewUrl);
        setLoopPreviewUrl(nextUrl);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan file video.'
      );
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleClearLocalVideo = async (slot: VideoSlot) => {
    setErrorMsg(null);
    try {
      await clearLocalVideoForSlot(slot);
      if (slot === 'finale') {
        if (finalePreviewUrl) URL.revokeObjectURL(finalePreviewUrl);
        setFinalePreviewUrl('');
        setFinaleVideoRecord(null);
      } else {
        if (loopPreviewUrl) URL.revokeObjectURL(loopPreviewUrl);
        setLoopPreviewUrl('');
        setLoopVideoRecord(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus video lokal.');
    }
  };

  const handleFitChange = (nextFit: VideoFitMode) => {
    setFitMode(nextFit);
    saveDualVideoPrefs({
      finaleUrl: finaleUrlInput,
      loopUrl: loopUrlInput,
      fitMode: nextFit,
      muteLoopVideo,
    });
  };

  const handleMuteLoopToggle = (nextMute: boolean) => {
    setMuteLoopVideo(nextMute);
    saveDualVideoPrefs({
      finaleUrl: finaleUrlInput,
      loopUrl: loopUrlInput,
      fitMode,
      muteLoopVideo: nextMute,
    });
  };

  const handleQuickBoost = async (amount: number) => {
    if (!onBoostEnergy || isBoosting) return;
    setIsBoosting(true);
    setErrorMsg(null);
    setBoostNotice(null);
    try {
      await onBoostEnergy(amount);
      setBoostNotice(`+${amount} Power berhasil dikirim ke layar utama!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim boost energy.');
    } finally {
      setIsBoosting(false);
    }
  };

  const applyOfficialCacTegalPreset = () => {
    setEventTitle(DEFAULT_SESSION_TEMPLATE.eventTitle);
    setEventSubtitle(DEFAULT_SESSION_TEMPLATE.eventSubtitle);
    setRewardTitle(DEFAULT_SESSION_TEMPLATE.rewardTitle);
    setTargetEnergy(DEFAULT_SESSION_TEMPLATE.targetEnergy);
    setLogoType('preset');
    setLogoPreset('crest');
    setLogoCustomUrl('');
    setLogoLabel(DEFAULT_SESSION_TEMPLATE.logoLabel);
  };

  const handleAddCommittee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommitteeEmail.trim()) return;
    setIsAddingEmail(true);
    setErrorMsg(null);
    try {
      await addCommitteeMemberEmail(user, newCommitteeEmail);
      setNewCommitteeEmail('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menambahkan email panitia.'
      );
    } finally {
      setIsAddingEmail(false);
    }
  };

  const handleRemoveCommittee = async (targetEmail: string) => {
    setErrorMsg(null);
    try {
      await removeCommitteeMemberEmail(user, targetEmail);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menghapus email panitia.'
      );
    }
  };

  const handleLogoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const dataUrl = await resizeLogoImageToDataUrl(file);
      setLogoCustomUrl(dataUrl);
      setLogoType('custom');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat file logo.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setErrorMsg(null);
    try {
      saveDualVideoPrefs({
        finaleUrl: finaleUrlInput,
        loopUrl: loopUrlInput,
        fitMode,
        muteLoopVideo,
      });

      const payload: SessionSettingsUpdate = {
        eventTitle,
        eventSubtitle,
        rewardTitle,
        targetEnergy: Number(targetEnergy) || 520,
        status,
        logoType,
        logoPreset,
        logoCustomUrl,
        logoLabel,
      };
      await updateSessionConfiguration(payload);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan acara.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleNextRound = async () => {
    setIsResetting(true);
    setErrorMsg(null);
    try {
      await startNextConferenceRound(session.roundNumber);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memulai ronde baru.');
    } finally {
      setIsResetting(false);
    }
  };

  const handleFullSessionReset = async () => {
    setIsResetting(true);
    setErrorMsg(null);
    try {
      await Promise.all([
        clearLocalVideoForSlot('finale').catch(() => {}),
        clearLocalVideoForSlot('loop').catch(() => {}),
      ]);
      saveDualVideoPrefs({
        finaleUrl: '',
        loopUrl: '',
        fitMode: 'contain',
        muteLoopVideo: true,
      });
      await resetFullConferenceSession(session.roundNumber);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mereset semua sesi.');
    } finally {
      setIsResetting(false);
    }
  };

  const hasFinaleVideo = Boolean(finaleVideoRecord || finaleUrlInput.trim());
  const hasLoopVideo = Boolean(loopVideoRecord || loopUrlInput.trim());

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="host-modal-title"
    >
      <div className="modal-panel" style={{ maxWidth: '680px' }}>
        <div className="modal-header">
          <h2 id="host-modal-title">Kontrol Panitia — CAC Tegal 52</h2>
          <button
            id="close-host-modal-btn"
            type="button"
            className="ghost-btn"
            onClick={onClose}
          >
            Tutup
          </button>
        </div>

        {errorMsg ? (
          <div className="alert-banner" role="alert">
            <p>{errorMsg}</p>
          </div>
        ) : null}

        {/* ================================================================
            KONTROL LAYAR UTAMA 4K (Dipindahkan dari panggung agar share screen bersih)
           ================================================================ */}
        <div className="committee-manager-box" style={{ borderColor: 'rgba(0, 194, 255, 0.32)' }}>
          <div className="bnd-kicker-tag" style={{ marginBottom: '0.25rem', color: 'var(--cyan-bright)' }}>
            🖥️ KONTROL LAYAR UTAMA 4K &amp; SIMULASI
          </div>
          <p style={{ margin: '0 0 0.65rem', fontSize: '0.79rem', color: 'var(--text-secondary)' }}>
            Layar Utama 4K dibuat bersih tanpa tombol pengganggu saat di-<em>share screen</em>.
            Atur QR, simulasi 120 peserta, dan podium pemenang dari sini.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
            <button
              id="modal-toggle-qr-btn"
              type="button"
              className="ghost-btn"
              style={{ padding: '0.44rem 0.85rem', fontSize: '0.79rem' }}
              onClick={onToggleQrDock}
            >
              {showQrDock ? 'Sembunyikan QR di Layar 4K' : 'Tampilkan QR di Layar 4K'}
            </button>
            <button
              id="modal-demo-120-btn"
              type="button"
              className="ghost-btn"
              style={{ padding: '0.44rem 0.85rem', fontSize: '0.79rem' }}
              onClick={() => {
                onToggleDemo120();
                onClose();
              }}
            >
              {demo120Active ? 'Hentikan Simulasi 120 Peserta' : '▶ Simulasi 120 Peserta'}
            </button>
            {onOpenLeaderboard ? (
              <button
                id="modal-open-leaderboard-btn"
                type="button"
                className="ghost-btn"
                style={{ padding: '0.44rem 0.85rem', fontSize: '0.79rem' }}
                onClick={onOpenLeaderboard}
              >
                🏆 Podium Pemenang Reward
              </button>
            ) : null}
          </div>
        </div>

        {/* ================================================================
            SECTION 0: ADMIN QUICK ENERGY BOOST (+50 / +100 / +250 / +500)
           ================================================================ */}
        {onBoostEnergy ? (
          <div className="committee-manager-box" style={{ borderColor: 'rgba(18, 247, 168, 0.35)' }}>
            <div className="bnd-kicker-tag" style={{ marginBottom: '0.25rem', color: 'var(--emerald-live)' }}>
              ⚡ SUBMIT ENERGY CEPAT (CADANGAN PANITIA)
            </div>
            <p style={{ margin: '0 0 0.65rem', fontSize: '0.79rem', color: 'var(--text-secondary)' }}>
              Gunakan jika penambahan energi dari peserta terasa lambat dan Anda ingin mendorong
              progres layar utama langsung menuju 100%.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              {BOOST_PRESETS.map((amt) => (
                <button
                  key={amt}
                  id={`modal-boost-${amt}-btn`}
                  type="button"
                  className="primary-btn"
                  disabled={isBoosting || session.status === 'paused'}
                  style={{ padding: '0.44rem 0.9rem', fontSize: '0.8rem' }}
                  onClick={() => void handleQuickBoost(amt)}
                >
                  {isBoosting ? '...' : `+${amt} Power`}
                </button>
              ))}
            </div>
            {boostNotice ? (
              <div style={{ marginTop: '0.5rem', fontSize: '0.78rem', color: 'var(--emerald-live)', fontWeight: 700 }}>
                ✓ {boostNotice}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* ================================================================
            SECTION 1: DUAL VIDEO FINALE (UTAMA 1X + LOOPING PENUTUP)
           ================================================================ */}
        <div className="finale-video-admin-box">
          <div className="bnd-kicker-tag" style={{ marginBottom: '0.35rem' }}>
            🎬 VIDEO FINALE 100% &amp; VIDEO LOOPING PENUTUP
          </div>
          <p
            style={{
              margin: '0 0 0.85rem',
              fontSize: '0.79rem',
              color: 'var(--text-secondary)',
              lineHeight: 1.5,
            }}
          >
            Saat energi mencapai <strong>100%</strong>, <strong>Video Finale Utama</strong> diputar
            1x, lalu otomatis dilanjutkan ke <strong>Video Looping Akhir</strong> secara berulang
            sampai ditutup panitia. Semua file tersimpan lokal di laptop proyektor ini agar{' '}
            <strong>anti-buffering</strong>.
          </p>

          {/* SLOT 1: VIDEO FINALE UTAMA */}
          <div className="video-upload-dropzone" style={{ marginBottom: '0.85rem' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
                flexWrap: 'wrap',
              }}
            >
              <strong style={{ fontSize: '0.82rem', color: 'var(--gold-bright)' }}>
                1. Video Finale Utama (Putar 1x saat 100%)
              </strong>
              {hasFinaleVideo && onPreviewFinaleVideo ? (
                <button
                  id="modal-test-finale-video-btn"
                  type="button"
                  className="ghost-btn"
                  style={{ padding: '0.3rem 0.72rem', fontSize: '0.74rem' }}
                  onClick={() => {
                    saveDualVideoPrefs({
                      finaleUrl: finaleUrlInput,
                      loopUrl: loopUrlInput,
                      fitMode,
                      muteLoopVideo,
                    });
                    onClose();
                    onPreviewFinaleVideo('finale');
                  }}
                >
                  ▶ Uji Putar Finale
                </button>
              ) : null}
            </div>

            <input
              id="finale-video-file-input"
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/*"
              onChange={(e) => void handleVideoFileSelect('finale', e)}
              style={{ display: 'none' }}
            />
            <label htmlFor="finale-video-file-input" className="video-upload-trigger-btn">
              {uploadingSlot === 'finale'
                ? 'Menyimpan Video Finale...'
                : finaleVideoRecord
                  ? 'Ganti File Video Finale (.MP4 / .WebM)'
                  : '+ Upload Video Finale Utama (.MP4 / .WebM)'}
            </label>

            {finaleVideoRecord ? (
              <div className="uploaded-video-card">
                {finalePreviewUrl ? (
                  <video
                    src={finalePreviewUrl}
                    className="uploaded-video-thumb"
                    muted
                    playsInline
                    onMouseEnter={(e) => e.currentTarget.play().catch(() => {})}
                    onMouseLeave={(e) => {
                      e.currentTarget.pause();
                      e.currentTarget.currentTime = 0;
                    }}
                  />
                ) : null}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      color: 'var(--emerald-live)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    ✓ {finaleVideoRecord.fileName}
                  </div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                    {formatBytesLabel(finaleVideoRecord.sizeBytes)} &bull; Siap diputar saat 100%
                  </div>
                </div>
                <button
                  id="remove-finale-video-btn"
                  type="button"
                  className="ghost-btn"
                  style={{ padding: '0.35rem 0.65rem', fontSize: '0.74rem' }}
                  onClick={() => void handleClearLocalVideo('finale')}
                >
                  Hapus
                </button>
              </div>
            ) : null}

            <input
              id="finale-video-url-input"
              type="url"
              className="text-input"
              placeholder="Atau URL Video Finale (opsional: https://.../finale.mp4)"
              value={finaleUrlInput}
              onChange={(e) => setFinaleUrlInput(e.target.value)}
            />
          </div>

          {/* SLOT 2: VIDEO LOOPING PENUTUP */}
          <div className="video-upload-dropzone" style={{ marginBottom: '0.85rem' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
                flexWrap: 'wrap',
              }}
            >
              <strong style={{ fontSize: '0.82rem', color: 'var(--cyan-bright)' }}>
                2. Video Looping Akhir (Putar Berulang Setelah Finale Selesai)
              </strong>
              {hasLoopVideo && onPreviewFinaleVideo ? (
                <button
                  id="modal-test-loop-video-btn"
                  type="button"
                  className="ghost-btn"
                  style={{ padding: '0.3rem 0.72rem', fontSize: '0.74rem' }}
                  onClick={() => {
                    saveDualVideoPrefs({
                      finaleUrl: finaleUrlInput,
                      loopUrl: loopUrlInput,
                      fitMode,
                      muteLoopVideo,
                    });
                    onClose();
                    onPreviewFinaleVideo('loop');
                  }}
                >
                  ↻ Uji Putar Looping
                </button>
              ) : null}
            </div>

            <input
              id="loop-video-file-input"
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/*"
              onChange={(e) => void handleVideoFileSelect('loop', e)}
              style={{ display: 'none' }}
            />
            <label htmlFor="loop-video-file-input" className="video-upload-trigger-btn">
              {uploadingSlot === 'loop'
                ? 'Menyimpan Video Looping...'
                : loopVideoRecord
                  ? 'Ganti File Video Looping Akhir (.MP4 / .WebM)'
                  : '+ Upload Video Looping Penutup (.MP4 / .WebM)'}
            </label>

            {loopVideoRecord ? (
              <div className="uploaded-video-card">
                {loopPreviewUrl ? (
                  <video
                    src={loopPreviewUrl}
                    className="uploaded-video-thumb"
                    muted
                    playsInline
                    onMouseEnter={(e) => e.currentTarget.play().catch(() => {})}
                    onMouseLeave={(e) => {
                      e.currentTarget.pause();
                      e.currentTarget.currentTime = 0;
                    }}
                  />
                ) : null}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      color: 'var(--emerald-live)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    ✓ {loopVideoRecord.fileName}
                  </div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                    {formatBytesLabel(loopVideoRecord.sizeBytes)} &bull; Loop terus sampai ditutup panitia
                  </div>
                </div>
                <button
                  id="remove-loop-video-btn"
                  type="button"
                  className="ghost-btn"
                  style={{ padding: '0.35rem 0.65rem', fontSize: '0.74rem' }}
                  onClick={() => void handleClearLocalVideo('loop')}
                >
                  Hapus
                </button>
              </div>
            ) : null}

            <input
              id="loop-video-url-input"
              type="url"
              className="text-input"
              placeholder="Atau URL Video Looping (opsional: https://.../looping-ready2027.mp4)"
              value={loopUrlInput}
              onChange={(e) => setLoopUrlInput(e.target.value)}
            />

            <label
              htmlFor="mute-loop-video-checkbox"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.55rem',
                fontSize: '0.79rem',
                color: muteLoopVideo ? 'var(--emerald-live)' : 'var(--text-secondary)',
                fontWeight: 600,
                cursor: 'pointer',
                paddingTop: '0.15rem',
              }}
            >
              <input
                id="mute-loop-video-checkbox"
                type="checkbox"
                checked={muteLoopVideo}
                onChange={(e) => handleMuteLoopToggle(e.target.checked)}
                style={{ width: '16px', height: '16px', accentColor: 'var(--emerald-live)' }}
              />
              <span>🔇 Bisukan suara Video Looping (hening, tanpa suara)</span>
            </label>
          </div>

          <div>
            <label
              htmlFor="video-fit-select"
              style={{
                display: 'block',
                fontSize: '0.76rem',
                color: 'var(--text-secondary)',
                marginBottom: '0.3rem',
              }}
            >
              Rasio Tampilan Video di Layar 4K
            </label>
            <select
              id="video-fit-select"
              className="select-input"
              value={fitMode}
              onChange={(e) => handleFitChange(e.target.value as VideoFitMode)}
            >
              <option value="contain">Utuh Penuh 16:9 (Tidak Terpotong)</option>
              <option value="cover">Full Layar Penuh Tanpa Tepi (Cover)</option>
            </select>
          </div>
        </div>

        {/* ================================================================
            SECTION 2: PRIMARY ADMIN COMMITTEE MANAGER
           ================================================================ */}
        {isPrimaryAdmin ? (
          <div className="committee-manager-box">
            <div className="bnd-kicker-tag" style={{ marginBottom: '0.25rem' }}>
              MANAJEMEN AKSES PANITIA
            </div>
            <p style={{ margin: '0 0 0.75rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Hanya Gmail di bawah ini yang melihat menu <strong>Layar Utama 4K</strong>,{' '}
              <strong>Statistik &amp; Reward</strong>, dan <strong>Panel Panitia</strong>.
            </p>

            {committeeRulesNotice ? (
              <div
                style={{
                  fontSize: '0.77rem',
                  color: 'var(--gold-bright)',
                  marginBottom: '0.65rem',
                }}
              >
                Catatan: Pastikan pembaruan aturan akses panitia terbaru sudah diaktifkan agar
                penambahan email panitia tersimpan.
              </div>
            ) : null}

            <div className="committee-badges-list">
              <span className="committee-email-chip primary-admin-chip">
                ★ {ORGANIZER_ADMIN_EMAIL} (Admin Utama)
              </span>
              {committeeList.map((m) => (
                <span key={m.email} className="committee-email-chip">
                  <span>{m.email}</span>
                  <button
                    type="button"
                    className="chip-remove-btn"
                    onClick={() => void handleRemoveCommittee(m.email)}
                    title={`Hapus akses panitia ${m.email}`}
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
              <input
                id="add-committee-email-input"
                type="email"
                className="text-input"
                placeholder="Tambah Gmail panitia lain (contoh: operator@gmail.com)"
                value={newCommitteeEmail}
                onChange={(e) => setNewCommitteeEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleAddCommittee(e);
                  }
                }}
              />
              <button
                id="add-committee-email-btn"
                type="button"
                className="ghost-btn"
                disabled={isAddingEmail || !newCommitteeEmail.trim()}
                onClick={(e) => void handleAddCommittee(e)}
              >
                {isAddingEmail ? '...' : '+ Tambah'}
              </button>
            </div>
          </div>
        ) : null}

        <form onSubmit={handleSave}>
          <div
            style={{
              marginBottom: '1rem',
              padding: '0.68rem 0.9rem',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(0, 194, 255, 0.08)',
              border: '1px solid rgba(0, 194, 255, 0.22)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontSize: '0.8rem', color: 'var(--text-primary)' }}>
              Gunakan logo PNG transparan resmi <strong>ASO Tegal 52</strong>:
            </span>
            <button
              id="apply-cactegal-preset-btn"
              type="button"
              className="ghost-btn"
              onClick={applyOfficialCacTegalPreset}
            >
              Reset ke Logo Resmi ASO Tegal 52
            </button>
          </div>

          <div className="form-field">
            <label htmlFor="host-event-title">Judul Utama Acara</label>
            <input
              id="host-event-title"
              type="text"
              className="text-input"
              maxLength={80}
              required
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label htmlFor="host-reward-title">Nama Reward Pengirim Power Terbanyak</label>
            <input
              id="host-reward-title"
              type="text"
              className="text-input"
              maxLength={80}
              required
              value={rewardTitle}
              onChange={(e) => setRewardTitle(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label htmlFor="host-target-energy">
              Target Total Power untuk 100% Reveal (Estimasi 120 Peserta: 2.600 – 5.200 Power)
            </label>
            <input
              id="host-target-energy"
              type="number"
              min={50}
              max={1000000}
              className="text-input"
              value={targetEnergy}
              onChange={(e) => setTargetEnergy(Number(e.target.value))}
            />
            <div className="preset-chips">
              {TARGET_PRESETS.map((val) => (
                <button
                  key={val}
                  type="button"
                  className={`preset-chip ${targetEnergy === val ? 'selected' : ''}`}
                  onClick={() => setTargetEnergy(val)}
                >
                  {val.toLocaleString('id-ID')} Power
                </button>
              ))}
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="host-status-select">Status Sesi Panggung</label>
            <select
              id="host-status-select"
              className="select-input"
              value={status}
              onChange={(e) => setStatus(e.target.value as SessionStatus)}
            >
              <option value="live">LIVE — Peserta Bisa Share Energy</option>
              <option value="paused">STANDBY / JEDA — Tahan Klik Sebelum Aba-aba MC</option>
              <option value="revealed">REVEALED — Buka Penuh Logo ASO Tegal 52 (100%)</option>
            </select>
          </div>

          <div className="form-field">
            <label>Aura Pendaran Tameng ASO Tegal 52</label>
            <div className="preset-chips">
              <button
                type="button"
                className={`preset-chip ${logoType === 'preset' && logoPreset === 'crest' ? 'selected' : ''}`}
                onClick={() => {
                  setLogoType('preset');
                  setLogoPreset('crest');
                }}
              >
                ASO Tegal 52 (Royal Solar)
              </button>
              <button
                type="button"
                className={`preset-chip ${logoType === 'preset' && logoPreset === 'nexus' ? 'selected' : ''}`}
                onClick={() => {
                  setLogoType('preset');
                  setLogoPreset('nexus');
                }}
              >
                ASO Tegal 52 (Quantum Cyan)
              </button>
              <button
                type="button"
                className={`preset-chip ${logoType === 'preset' && logoPreset === 'horizon' ? 'selected' : ''}`}
                onClick={() => {
                  setLogoType('preset');
                  setLogoPreset('horizon');
                }}
              >
                ASO Tegal 52 (Crimson Dawn)
              </button>
              <button
                type="button"
                className={`preset-chip ${logoType === 'custom' ? 'selected' : ''}`}
                onClick={() => setLogoType('custom')}
              >
                Unggah PNG Transparan Lain
              </button>
            </div>

            {logoType === 'custom' ? (
              <div
                style={{
                  background: 'rgba(4, 13, 31, 0.72)',
                  border: '1px solid var(--hairline)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '0.85rem',
                  marginTop: '0.7rem',
                }}
              >
                <label htmlFor="host-logo-upload" style={{ marginBottom: '0.4rem' }}>
                  Unggah File PNG / SVG Transparan
                </label>
                <input
                  id="host-logo-upload"
                  type="file"
                  accept="image/png,image/svg+xml"
                  onChange={handleLogoFileUpload}
                  style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}
                />
              </div>
            ) : null}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
            <button type="button" className="ghost-btn" onClick={onClose}>
              Batal
            </button>
            <button
              id="save-host-settings-btn"
              type="submit"
              className="primary-btn"
              disabled={isSaving}
            >
              {isSaving ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>
        </form>

        <div className="danger-zone" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '0.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <strong style={{ fontSize: '0.88rem', display: 'block' }}>
                Reset Peserta &amp; Energi ke 0% (Ronde #{session.roundNumber})
              </strong>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Hapus seluruh input energi, klik &amp; statistik peserta ke 0% (pengaturan acara &amp; video tetap tersimpan).
              </span>
            </div>

            {confirmReset !== 'round' ? (
              <button
                id="prepare-new-round-btn"
                type="button"
                className="ghost-btn"
                onClick={() => setConfirmReset('round')}
              >
                Reset Peserta ke 0%
              </button>
            ) : (
              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={() => setConfirmReset('none')}
                >
                  Batal
                </button>
                <button
                  id="confirm-new-round-btn"
                  type="button"
                  className="primary-btn"
                  disabled={isResetting}
                  onClick={handleNextRound}
                >
                  {isResetting ? 'Memproses...' : 'Ya, Reset ke 0%'}
                </button>
              </div>
            )}
          </div>

          <div
            style={{
              paddingTop: '0.8rem',
              borderTop: '1px solid rgba(255, 46, 84, 0.22)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <strong style={{ fontSize: '0.88rem', display: 'block', color: '#ff708d' }}>
                Reset Total Semua Sesi (Peserta + Pengaturan + Video)
              </strong>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Kosongkan semua data peserta &amp; skor ke 0%, kembalikan judul/target/logo ke awal, dan hapus video tersimpan.
              </span>
            </div>

            {confirmReset !== 'full' ? (
              <button
                id="prepare-full-reset-btn"
                type="button"
                className="ghost-btn"
                style={{ borderColor: 'rgba(255, 46, 84, 0.45)', color: '#ff8da3' }}
                onClick={() => setConfirmReset('full')}
              >
                Reset Total Sesi
              </button>
            ) : (
              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={() => setConfirmReset('none')}
                >
                  Batal
                </button>
                <button
                  id="confirm-full-reset-btn"
                  type="button"
                  className="primary-btn"
                  style={{ background: 'linear-gradient(135deg, #ff4d6d, #d90429)', color: '#ffffff' }}
                  disabled={isResetting}
                  onClick={handleFullSessionReset}
                >
                  {isResetting ? 'Mereset...' : 'Ya, Reset Total'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
