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
  resizeLogoImageToDataUrl,
  startNextConferenceRound,
  subscribeToCommitteeRoster,
  updateSessionConfiguration,
} from '../firebase/conferenceService';
import {
  StoredLocalFinaleVideo,
  VideoFitMode,
  clearLocalFinaleVideoFile,
  formatBytesLabel,
  getLocalFinaleVideoRecord,
  readFinaleVideoUrlPrefs,
  saveFinaleVideoUrlPrefs,
  saveLocalFinaleVideoFile,
  updateLocalFinaleVideoOptions,
} from '../utils/finaleVideoStore';

interface HostControlModalProps {
  user: User;
  session: ConferenceSession;
  onClose: () => void;
  onPreviewFinaleVideo?: () => void;
}

const TARGET_PRESETS = [260, 520, 1000, 2600, 5200, 10000];

export const HostControlModal: React.FC<HostControlModalProps> = ({
  user,
  session,
  onClose,
  onPreviewFinaleVideo,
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

  // Finale 100% Video Upload & Configuration State
  const [localVideoRecord, setLocalVideoRecord] = useState<StoredLocalFinaleVideo | null>(null);
  const [localVideoPreviewUrl, setLocalVideoPreviewUrl] = useState<string>('');
  const [videoUrlInput, setVideoUrlInput] = useState<string>(
    () => readFinaleVideoUrlPrefs().videoUrl
  );
  const [loopVideo, setLoopVideo] = useState<boolean>(
    () => readFinaleVideoUrlPrefs().loopVideo
  );
  const [fitMode, setFitMode] = useState<VideoFitMode>(
    () => readFinaleVideoUrlPrefs().fitMode
  );
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);

  const [committeeList, setCommitteeList] = useState<CommitteeMemberDoc[]>([]);
  const [newCommitteeEmail, setNewCommitteeEmail] = useState('');
  const [isAddingEmail, setIsAddingEmail] = useState(false);
  const [committeeRulesNotice, setCommitteeRulesNotice] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isPrimaryAdmin = isPrimaryOrganizerAdmin(user);

  // Load any stored local 4K video from IndexedDB for preview
  useEffect(() => {
    let activeObjUrl = '';
    getLocalFinaleVideoRecord()
      .then((rec) => {
        if (!rec) return;
        setLocalVideoRecord(rec);
        setLoopVideo(rec.loopVideo);
        setFitMode(rec.fitMode);
        activeObjUrl = URL.createObjectURL(rec.blob);
        setLocalVideoPreviewUrl(activeObjUrl);
      })
      .catch(() => {});

    return () => {
      if (activeObjUrl) {
        URL.revokeObjectURL(activeObjUrl);
      }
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

  const handleVideoFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingVideo(true);
    setErrorMsg(null);
    try {
      const saved = await saveLocalFinaleVideoFile(file, { loopVideo, fitMode });
      setLocalVideoRecord(saved);
      if (localVideoPreviewUrl) {
        URL.revokeObjectURL(localVideoPreviewUrl);
      }
      setLocalVideoPreviewUrl(URL.createObjectURL(saved.blob));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan file video finale.'
      );
    } finally {
      setIsUploadingVideo(false);
    }
  };

  const handleClearLocalVideo = async () => {
    setErrorMsg(null);
    try {
      await clearLocalFinaleVideoFile();
      if (localVideoPreviewUrl) {
        URL.revokeObjectURL(localVideoPreviewUrl);
      }
      setLocalVideoPreviewUrl('');
      setLocalVideoRecord(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus video lokal.');
    }
  };

  const handleVideoOptionChange = async (nextLoop: boolean, nextFit: VideoFitMode) => {
    setLoopVideo(nextLoop);
    setFitMode(nextFit);
    await updateLocalFinaleVideoOptions({ loopVideo: nextLoop, fitMode: nextFit }).catch(
      () => {}
    );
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
      saveFinaleVideoUrlPrefs({
        videoUrl: videoUrlInput,
        loopVideo,
        fitMode,
      });
      await updateLocalFinaleVideoOptions({ loopVideo, fitMode }).catch(() => {});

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

  const hasAnyFinaleVideo = Boolean(localVideoRecord || videoUrlInput.trim());

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="host-modal-title"
    >
      <div className="modal-panel" style={{ maxWidth: '660px' }}>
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
            SECTION 1: UPLOAD VIDEO FINALE SAAT LOGO TERISI PENUH 100%
           ================================================================ */}
        <div className="finale-video-admin-box">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              flexWrap: 'wrap',
              marginBottom: '0.4rem',
            }}
          >
            <div className="bnd-kicker-tag" style={{ marginBottom: 0 }}>
              🎬 VIDEO FINALE (OTOMATIS PUTAR SAAT ENERGI 100% PENUH)
            </div>
            {hasAnyFinaleVideo && onPreviewFinaleVideo ? (
              <button
                id="modal-test-finale-video-btn"
                type="button"
                className="primary-btn"
                style={{ padding: '0.4rem 0.85rem', fontSize: '0.76rem' }}
                onClick={() => {
                  saveFinaleVideoUrlPrefs({ videoUrl: videoUrlInput, loopVideo, fitMode });
                  onClose();
                  onPreviewFinaleVideo();
                }}
              >
                ▶ Uji Putar Video Sekarang
              </button>
            ) : null}
          </div>

          <p
            style={{
              margin: '0 0 0.85rem',
              fontSize: '0.8rem',
              color: 'var(--text-secondary)',
              lineHeight: 1.5,
            }}
          >
            Unggah file video buatan Anda (<strong>.MP4 / .WebM / .MOV</strong> — bebas ukuran
            hingga ratusan MB / 4K penuh, tersimpan langsung di browser laptop proyektor ini agar{' '}
            <strong>anti-buffering</strong> saat acara berlangsung).
          </p>

          <div className="video-upload-dropzone">
            <input
              id="finale-video-file-input"
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/*"
              onChange={handleVideoFileSelect}
              style={{ display: 'none' }}
            />
            <label htmlFor="finale-video-file-input" className="video-upload-trigger-btn">
              {isUploadingVideo
                ? 'Menyimpan Video 4K...'
                : localVideoRecord
                  ? 'Ganti File Video Lokal (.MP4 / .WebM)'
                  : '+ Upload File Video Finale dari Perangkat Ini'}
            </label>

            {localVideoRecord ? (
              <div className="uploaded-video-card">
                {localVideoPreviewUrl ? (
                  <video
                    src={localVideoPreviewUrl}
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
                      fontSize: '0.84rem',
                      color: 'var(--emerald-live)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    ✓ {localVideoRecord.fileName}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Ukuran: {formatBytesLabel(localVideoRecord.sizeBytes)} &bull; Siap diputar
                    instan tanpa internet saat 100%
                  </div>
                </div>
                <button
                  id="remove-local-video-btn"
                  type="button"
                  className="ghost-btn"
                  style={{ padding: '0.38rem 0.7rem', fontSize: '0.75rem' }}
                  onClick={() => void handleClearLocalVideo()}
                >
                  Hapus
                </button>
              </div>
            ) : null}
          </div>

          <div className="form-field" style={{ marginTop: '0.8rem', marginBottom: '0.75rem' }}>
            <label htmlFor="finale-video-url-input">
              Atau Link URL Video Online (Opsional — Direct HTTPS .MP4 / YouTube)
            </label>
            <input
              id="finale-video-url-input"
              type="url"
              className="text-input"
              placeholder="https://contoh.com/video-ready-2027-tegal.mp4"
              value={videoUrlInput}
              onChange={(e) => setVideoUrlInput(e.target.value)}
            />
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '0.75rem',
            }}
          >
            <div>
              <label
                htmlFor="video-fit-select"
                style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '0.3rem' }}
              >
                Rasio Tampilan Video di Layar 4K
              </label>
              <select
                id="video-fit-select"
                className="select-input"
                value={fitMode}
                onChange={(e) =>
                  void handleVideoOptionChange(loopVideo, e.target.value as VideoFitMode)
                }
              >
                <option value="contain">Utuh Penuh 16:9 (Tidak Terpotong)</option>
                <option value="cover">Full Layar Penuh Tanpa Tepi (Cover)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="video-end-behavior-select"
                style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '0.3rem' }}
              >
                Setelah Video Selesai Diputar
              </label>
              <select
                id="video-end-behavior-select"
                className="select-input"
                value={loopVideo ? 'loop' : 'hold'}
                onChange={(e) =>
                  void handleVideoOptionChange(e.target.value === 'loop', fitMode)
                }
              >
                <option value="hold">Tahan di Frame Terakhir (End-Card Tetap Tampil)</option>
                <option value="loop">Putar Berulang Otomatis (Loop)</option>
              </select>
            </div>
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

        <div className="danger-zone">
          <div>
            <strong style={{ fontSize: '0.88rem', display: 'block' }}>
              Mulai Ronde Baru (Saat Ini Ronde #{session.roundNumber})
            </strong>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              Reset daya logo &amp; skor seluruh peserta ke 0% setelah selesai gladi resik.
            </span>
          </div>

          {!confirmReset ? (
            <button
              id="prepare-new-round-btn"
              type="button"
              className="ghost-btn"
              onClick={() => setConfirmReset(true)}
            >
              Mulai Ronde #{session.roundNumber + 1}
            </button>
          ) : (
            <div style={{ display: 'flex', gap: '0.45rem' }}>
              <button
                type="button"
                className="ghost-btn"
                onClick={() => setConfirmReset(false)}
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
      </div>
    </div>
  );
};
