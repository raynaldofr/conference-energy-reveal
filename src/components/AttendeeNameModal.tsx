import React, { useEffect, useState } from 'react';
import { computeInitials } from '../firebase/conferenceService';

interface AttendeeNameModalProps {
  initialName: string;
  initialOrganization: string;
  gmailAddress?: string | null;
  isFirstSetup?: boolean;
  onSave: (realName: string, organization: string) => Promise<void>;
  onClose: () => void;
}

export const AttendeeNameModal: React.FC<AttendeeNameModalProps> = ({
  initialName,
  initialOrganization,
  gmailAddress,
  isFirstSetup = false,
  onSave,
  onClose,
}) => {
  const [nameInput, setNameInput] = useState(initialName);
  const [orgInput, setOrgInput] = useState(initialOrganization);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setNameInput(initialName);
  }, [initialName]);

  useEffect(() => {
    setOrgInput(initialOrganization);
  }, [initialOrganization]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setIsSaving(true);
    try {
      await onSave(nameInput.trim(), orgInput.trim());
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="attendee-name-modal-title"
    >
      <div className="modal-panel attendee-onboarding-panel">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', marginBottom: '1rem' }}>
          <div className="avatar-circle" style={{ width: '54px', height: '54px', fontSize: '1.1rem' }}>
            {computeInitials(nameInput || 'CT')}
          </div>
          <div>
            <div className="bnd-kicker-tag" style={{ marginBottom: '0.2rem' }}>
              IDENTITAS PESERTA CAC TEGAL 52
            </div>
            <h2
              id="attendee-name-modal-title"
              style={{
                margin: 0,
                fontFamily: 'var(--font-display)',
                fontSize: '1.12rem',
                letterSpacing: '0.02em',
              }}
            >
              {isFirstSetup ? 'Isi Nama Lengkap Asli Anda' : 'Ubah Nama Tampilan Peserta'}
            </h2>
          </div>
        </div>

        <p
          style={{
            margin: '0 0 1.2rem',
            fontSize: '0.88rem',
            lineHeight: 1.55,
            color: 'var(--text-secondary)',
          }}
        >
          Nama ini akan memancar langsung di <strong>Layar Utama 4K</strong> setiap kali Anda
          menembakkan energi dan digunakan untuk pengumuman pemenang <strong>Reward</strong>.
          {gmailAddress ? (
            <span style={{ display: 'block', marginTop: '0.3rem', fontSize: '0.78rem', opacity: 0.8 }}>
              Terhubung via Gmail: {gmailAddress}
            </span>
          ) : null}
        </p>

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="modal-real-name-input">Nama Lengkap Asli Peserta</label>
            <input
              id="modal-real-name-input"
              type="text"
              className="text-input"
              maxLength={60}
              required
              autoFocus
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Contoh: Budi Santoso"
            />
          </div>

          <div className="form-field">
            <label htmlFor="modal-org-input">Tim / Rayon / Meja (Opsional)</label>
            <input
              id="modal-org-input"
              type="text"
              className="text-input"
              maxLength={60}
              value={orgInput}
              onChange={(e) => setOrgInput(e.target.value)}
              placeholder="Contoh: ASO Tegal 52 / Meja VIP 2"
            />
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '0.65rem',
              marginTop: '1.35rem',
            }}
          >
            {!isFirstSetup ? (
              <button
                id="cancel-name-modal-btn"
                type="button"
                className="ghost-btn"
                onClick={onClose}
              >
                Batal
              </button>
            ) : null}
            <button
              id="confirm-name-modal-btn"
              type="submit"
              className="primary-btn"
              style={{ flex: isFirstSetup ? 1 : undefined, padding: '0.76rem 1.25rem' }}
              disabled={isSaving || !nameInput.trim()}
            >
              {isSaving
                ? 'Menyimpan...'
                : isFirstSetup
                  ? 'Simpan Nama & Mulai Share Energy ⚡'
                  : 'Simpan Nama Peserta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
