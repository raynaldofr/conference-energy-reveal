import React, { useState } from 'react';
import { ConferenceSession, LogoPreset, LogoType, SessionStatus } from '../types/conference';
import {
  SessionSettingsUpdate,
  resizeLogoImageToDataUrl,
  startNextConferenceRound,
  updateSessionConfiguration,
} from '../firebase/conferenceService';

interface HostControlModalProps {
  session: ConferenceSession;
  onClose: () => void;
}

const TARGET_PRESETS = [250, 500, 1000, 2500, 5000, 10000];

export const HostControlModal: React.FC<HostControlModalProps> = ({ session, onClose }) => {
  const [eventTitle, setEventTitle] = useState(session.eventTitle);
  const [eventSubtitle, setEventSubtitle] = useState(session.eventSubtitle);
  const [rewardTitle, setRewardTitle] = useState(session.rewardTitle);
  const [targetEnergy, setTargetEnergy] = useState(session.targetEnergy);
  const [status, setStatus] = useState<SessionStatus>(session.status);
  const [logoType, setLogoType] = useState<LogoType>(session.logoType);
  const [logoPreset, setLogoPreset] = useState<LogoPreset>(session.logoPreset);
  const [logoCustomUrl, setLogoCustomUrl] = useState(session.logoCustomUrl);
  const [logoLabel, setLogoLabel] = useState(session.logoLabel);

  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
      const payload: SessionSettingsUpdate = {
        eventTitle,
        eventSubtitle,
        rewardTitle,
        targetEnergy: Number(targetEnergy) || 500,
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

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="host-modal-title"
    >
      <div className="modal-panel">
        <div className="modal-header">
          <h2 id="host-modal-title">Pengaturan Panitia &amp; Logo Acara</h2>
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

        <form onSubmit={handleSave}>
          <div className="form-field">
            <label htmlFor="host-event-title">Nama Acara / Sesi Gimmick</label>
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
            <label htmlFor="host-event-subtitle">Subjudul / Ajakan MC di Layar</label>
            <input
              id="host-event-subtitle"
              type="text"
              className="text-input"
              maxLength={140}
              value={eventSubtitle}
              onChange={(e) => setEventSubtitle(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label htmlFor="host-reward-title">Nama Reward untuk Pengirim Energy Terbanyak</label>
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
              Target Total Energy untuk 100% Buka Logo (50 – 1.000.000)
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
                  {val.toLocaleString('id-ID')} Energy
                </button>
              ))}
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="host-status-select">Status Pengiriman Energy</label>
            <select
              id="host-status-select"
              className="select-input"
              value={status}
              onChange={(e) => setStatus(e.target.value as SessionStatus)}
            >
              <option value="live">Aktif (Peserta Bisa Mengirim Energy)</option>
              <option value="paused">Jeda Sementara (Tahan Klik Sebelum Aba-aba MC)</option>
              <option value="revealed">Buka Logo Penuh 100% Sekarang</option>
            </select>
          </div>

          <div className="form-field">
            <label>Pilih Tampilan Logo yang Akan Ditampilkan</label>
            <div className="preset-chips" style={{ marginBottom: '0.75rem' }}>
              <button
                type="button"
                className={`preset-chip ${logoType === 'preset' && logoPreset === 'crest' ? 'selected' : ''}`}
                onClick={() => {
                  setLogoType('preset');
                  setLogoPreset('crest');
                }}
              >
                Emblem Petir Energi
              </button>
              <button
                type="button"
                className={`preset-chip ${logoType === 'preset' && logoPreset === 'nexus' ? 'selected' : ''}`}
                onClick={() => {
                  setLogoType('preset');
                  setLogoPreset('nexus');
                }}
              >
                Emblem Heksagon Nexus
              </button>
              <button
                type="button"
                className={`preset-chip ${logoType === 'preset' && logoPreset === 'horizon' ? 'selected' : ''}`}
                onClick={() => {
                  setLogoType('preset');
                  setLogoPreset('horizon');
                }}
              >
                Emblem Horizon Summit
              </button>
              <button
                type="button"
                className={`preset-chip ${logoType === 'custom' ? 'selected' : ''}`}
                onClick={() => setLogoType('custom')}
              >
                Logo Kustom (Unggah / URL)
              </button>
            </div>

            {logoType === 'custom' ? (
              <div
                style={{
                  background: 'hsl(216, 28%, 7.5%)',
                  border: '1px solid var(--hairline)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '0.85rem',
                  marginBottom: '0.75rem',
                }}
              >
                <label htmlFor="host-logo-upload" style={{ marginBottom: '0.4rem' }}>
                  Unggah File Logo Acara (PNG / SVG / WebP / JPG transparan)
                </label>
                <input
                  id="host-logo-upload"
                  type="file"
                  accept="image/png,image/svg+xml,image/webp,image/jpeg"
                  onChange={handleLogoFileUpload}
                  style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '0.65rem' }}
                />
                <label htmlFor="host-logo-url">Atau Tempel URL Gambar HTTPS</label>
                <input
                  id="host-logo-url"
                  type="text"
                  className="text-input"
                  placeholder="https://contoh.com/logo-acara.png"
                  value={logoCustomUrl.startsWith('data:') ? '' : logoCustomUrl}
                  onChange={(e) => setLogoCustomUrl(e.target.value)}
                />
                {logoCustomUrl ? (
                  <div style={{ marginTop: '0.6rem', fontSize: '0.78rem', color: 'var(--emerald-live)' }}>
                    Logo kustom siap ditampilkan di layar utama.
                  </div>
                ) : null}
              </div>
            ) : null}

            <label htmlFor="host-logo-label">Teks Nama Brand / Konferensi di Bawah Logo</label>
            <input
              id="host-logo-label"
              type="text"
              className="text-input"
              maxLength={48}
              value={logoLabel}
              onChange={(e) => setLogoLabel(e.target.value)}
              placeholder="Contoh: ANNUAL CONFERENCE 2026"
            />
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
              Mengatur ulang progres energi layar &amp; papan skor ke 0 untuk gladi resik atau sesi
              berikutnya.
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
                {isResetting ? 'Memproses...' : 'Ya, Reset ke 0'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
