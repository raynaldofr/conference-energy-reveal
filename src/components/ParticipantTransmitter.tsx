import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ConferenceParticipant,
  ConferenceSession,
  EnergyColorId,
} from '../types/conference';
import {
  ENERGY_COLOR_OPTIONS,
  ENERGY_EMOTE_OPTIONS,
  computeInitials,
  getEnergyColorOption,
} from '../firebase/conferenceService';
import { ConferenceEmblem } from './ConferenceEmblem';

interface FloatingParticle {
  id: number;
  x: number;
  y: number;
  emote: string;
}

interface UpwardLaserBolt {
  id: number;
  offsetX: number;
  primaryHex: string;
  emote: string;
}

interface ParticipantTransmitterProps {
  user: User | null;
  session: ConferenceSession;
  currentParticipant: ConferenceParticipant | null;
  currentRank: number | null;
  pendingEnergy: number;
  totalEnergy: number;
  participantCount: number;
  realName: string;
  organization: string;
  selectedColorId: EnergyColorId;
  selectedEmote: string;
  onSelectColor: (colorId: EnergyColorId) => void;
  onSelectEmote: (emote: string) => void;
  onOpenNameModal: () => void;
  onTapEnergy: () => void;
  onRequestSignIn: () => void;
}

export const ParticipantTransmitter: React.FC<ParticipantTransmitterProps> = ({
  user,
  session,
  currentParticipant,
  currentRank,
  pendingEnergy,
  totalEnergy,
  participantCount,
  realName,
  organization,
  selectedColorId,
  selectedEmote,
  onSelectColor,
  onSelectEmote,
  onOpenNameModal,
  onTapEnergy,
  onRequestSignIn,
}) => {
  const [particles, setParticles] = useState<FloatingParticle[]>([]);
  const [upwardBolts, setUpwardBolts] = useState<UpwardLaserBolt[]>([]);
  const [comboStreak, setComboStreak] = useState(0);
  const [isPressing, setIsPressing] = useState(false);
  const [targetAbsorbing, setTargetAbsorbing] = useState(false);
  const lastPointerTapMsRef = useRef(0);

  const activeColor = useMemo(
    () => getEnergyColorOption(selectedColorId),
    [selectedColorId]
  );

  useEffect(() => {
    if (comboStreak === 0) return;
    const timer = window.setTimeout(() => {
      setComboStreak(0);
    }, 1700);
    return () => window.clearTimeout(timer);
  }, [comboStreak]);

  const target = Math.max(50, session.targetEnergy);
  const displayTotalEnergy = totalEnergy + pendingEnergy;
  const progressPct =
    session.status === 'revealed'
      ? 100
      : Math.min(100, Math.max(0, (displayTotalEnergy / target) * 100));

  const myEnergy = (currentParticipant?.energySent || 0) + pendingEnergy;
  const isPaused = session.status === 'paused';

  const overdriveLabel = useMemo(() => {
    if (comboStreak >= 25) return 'BRAND NEW DAY MAX POWER!';
    if (comboStreak >= 12) return 'TEGAL 52 HYPER SURGE!';
    if (comboStreak >= 5) return 'SOLAR DAWN OVERDRIVE!';
    if (comboStreak >= 1) return 'ENERGY STREAM ACTIVE';
    return 'SIAP SHARE ENERGY';
  }, [comboStreak]);

  const triggerShareTap = (clientX: number, clientY: number, btnEl: HTMLButtonElement) => {
    if (isPaused) return;

    const rect = btnEl.getBoundingClientRect();
    const relX = clientX ? clientX - rect.left : rect.width / 2;
    const relY = clientY ? clientY - rect.top : rect.height / 2;
    const effectId = Date.now() + Math.random();

    setIsPressing(true);
    window.setTimeout(() => setIsPressing(false), 80);

    if (user) {
      const spreadOffset = (Math.random() - 0.5) * 82;

      setParticles((prev) => [
        ...prev.slice(-15),
        { id: effectId, x: relX, y: relY, emote: selectedEmote },
      ]);
      setUpwardBolts((prev) => [
        ...prev.slice(-12),
        {
          id: effectId,
          offsetX: spreadOffset,
          primaryHex: activeColor.primaryHex,
          emote: selectedEmote,
        },
      ]);
      setComboStreak((prev) => prev + 1);

      window.setTimeout(() => {
        setTargetAbsorbing(true);
        window.setTimeout(() => setTargetAbsorbing(false), 140);
      }, 155);

      window.setTimeout(() => {
        setParticles((prev) => prev.filter((s) => s.id !== effectId));
        setUpwardBolts((prev) => prev.filter((b) => b.id !== effectId));
      }, 680);

      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(comboStreak >= 12 ? [16, 10, 16] : 14);
        } catch {
          // Ignore unsupported vibration
        }
      }
    }

    onTapEnergy();
  };

  // Zero-latency touch/pointer trigger so mobile tapping feels instant!
  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (isPaused) return;
    lastPointerTapMsRef.current = Date.now();
    triggerShareTap(e.clientX, e.clientY, e.currentTarget);
  };

  // Keyboard accessibility fallback (Enter / Space) without double-firing pointer taps
  const handleKeyClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (Date.now() - lastPointerTapMsRef.current < 450) return;
    triggerShareTap(e.clientX, e.clientY, e.currentTarget);
  };

  return (
    <div className="attendee-experience-wrap">
      <section
        className="surface-card attendee-reactor-card"
        style={
          {
            '--user-energy-primary': activeColor.primaryHex,
            '--user-energy-secondary': activeColor.secondaryHex,
            '--user-energy-glow': activeColor.glowRgba,
          } as React.CSSProperties
        }
        aria-label="Arena Share Energy Peserta CAC Tegal 52"
      >
        {/* Top Attendee Identity Pill + Edit Name Action */}
        {user ? (
          <div className="attendee-identity-strip">
            <div className="attendee-id-left">
              <div
                className="avatar-circle"
                style={{
                  width: '40px',
                  height: '40px',
                  fontSize: '0.86rem',
                  borderColor: activeColor.primaryHex,
                  color: activeColor.primaryHex,
                }}
              >
                {computeInitials(realName)}
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="attendee-name-line">{realName}</div>
                <div className="attendee-org-line">
                  {organization || 'Peserta CAC Tegal 52'}
                </div>
              </div>
            </div>

            <button
              id="card-edit-name-btn"
              type="button"
              className="edit-name-pill-btn"
              onClick={onOpenNameModal}
            >
              ✎ Ubah Nama
            </button>
          </div>
        ) : (
          <div style={{ textAlign: 'center', marginBottom: '0.8rem' }}>
            <div className="bnd-kicker-tag">BRAND NEW DAY &bull; CAC TEGAL 52</div>
            <h1 className="attendee-hero-title">{session.eventTitle}</h1>
          </div>
        )}

        {/* Compact Live Telemetry + Mini ASO Tegal 52 Shield Target */}
        <div className="attendee-live-hud">
          <div
            className={`mini-crest-pod ${targetAbsorbing ? 'absorbing-hit' : ''}`}
            style={
              targetAbsorbing
                ? { filter: `drop-shadow(0 0 18px ${activeColor.primaryHex})` }
                : undefined
            }
          >
            <div className="mini-crest-hologram">
              <ConferenceEmblem
                logoType={session.logoType}
                logoPreset={session.logoPreset}
                logoCustomUrl={session.logoCustomUrl}
                renderMode="hologram"
              />
            </div>
            <div
              className="mini-crest-materialized"
              style={{ clipPath: `inset(${Math.max(0, 100 - progressPct).toFixed(1)}% 0% 0% 0%)` }}
            >
              <ConferenceEmblem
                logoType={session.logoType}
                logoPreset={session.logoPreset}
                logoCustomUrl={session.logoCustomUrl}
                renderMode="materialized"
              />
            </div>
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="progress-meta" style={{ marginBottom: '0.35rem' }}>
              <span className="progress-label">DAYA TAMENG ASO TEGAL 52</span>
              <span
                className="progress-numbers"
                style={{ color: activeColor.primaryHex }}
              >
                {progressPct.toFixed(1)}%
              </span>
            </div>
            <div className="progress-track" style={{ height: '9px' }}>
              <div
                className="progress-fill"
                style={{
                  width: `${progressPct}%`,
                  background: `linear-gradient(90deg, ${activeColor.secondaryHex}, ${activeColor.primaryHex})`,
                  boxShadow: `0 0 16px ${activeColor.glowRgba}`,
                }}
              />
            </div>

            <div className="attendee-mini-kpis">
              <span>
                Power Saya:{' '}
                <strong className="mono-num" style={{ color: activeColor.primaryHex }}>
                  {myEnergy.toLocaleString('id-ID')}
                </strong>
              </span>
              <span>
                Rank:{' '}
                <strong className="mono-num">
                  {currentRank ? `#${currentRank}` : '-'}
                </strong>
              </span>
              <span>
                <strong className="mono-num">{participantCount}</strong> Peserta
              </span>
            </div>
          </div>
        </div>

        {/* INTERACTIVE CUSTOMIZER DOCK: WARNA ENERGY & EMOT SEMANGAT (ATAS) */}
        <div className="customizer-dock" style={{ marginTop: '0.6rem' }}>
          <div className="customizer-group">
            <span className="customizer-label">PILIH WARNA SINAR ENERGY</span>
            <div className="color-orb-row" role="radiogroup" aria-label="Pilih Warna Sinar Energy">
              {ENERGY_COLOR_OPTIONS.map((opt) => {
                const isSelected = opt.id === selectedColorId;
                return (
                  <button
                    key={opt.id}
                    id={`color-orb-${opt.id}`}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={`color-orb-btn ${isSelected ? 'selected' : ''}`}
                    onClick={() => onSelectColor(opt.id)}
                  >
                    <span
                      className="color-orb-dot"
                      style={{
                        background: `radial-gradient(circle at 32% 30%, #ffffff, ${opt.primaryHex} 55%, ${opt.secondaryHex})`,
                        boxShadow: isSelected ? `0 0 16px ${opt.primaryHex}` : 'none',
                      }}
                    />
                    <span className="color-orb-name">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="customizer-group" style={{ marginTop: '0.65rem' }}>
            <span className="customizer-label">PILIH EMOT PANCARAN LAYAR 4K</span>
            <div className="emote-selector-row" role="radiogroup" aria-label="Pilih Emot Energy">
              {ENERGY_EMOTE_OPTIONS.map((em, idx) => {
                const isSelected = em === selectedEmote;
                return (
                  <button
                    key={em}
                    id={`emote-btn-${idx}`}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={`emote-pill-btn ${isSelected ? 'selected' : ''}`}
                    style={
                      isSelected
                        ? {
                            borderColor: activeColor.primaryHex,
                            boxShadow: `0 0 16px ${activeColor.glowRgba}`,
                          }
                        : undefined
                    }
                    onClick={() => onSelectEmote(em)}
                  >
                    {em}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* CENTERPIECE: SHARE ENERGY REACTOR CORE (BAWAH — DEKAT JEMPOL) */}
        <div className="core-arena attendee-core-arena">
          <div className="upward-beam-conduit" aria-hidden="true">
            {upwardBolts.map((bolt) => (
              <span
                key={bolt.id}
                className="upward-custom-bolt"
                style={{
                  left: `calc(50% + ${bolt.offsetX}px)`,
                  background: `linear-gradient(180deg, #ffffff 0%, ${bolt.primaryHex} 45%, transparent 100%)`,
                  boxShadow: `0 0 22px ${bolt.primaryHex}`,
                }}
              >
                <span className="bolt-riding-emote">{bolt.emote}</span>
              </span>
            ))}
          </div>

          <div className="reactor-outer-turret">
            <div
              className="turret-spin-ring"
              style={{
                borderColor: activeColor.primaryHex,
                animationDuration:
                  comboStreak >= 15 ? '1.8s' : comboStreak >= 5 ? '4s' : '11s',
              }}
              aria-hidden="true"
            />
            <div
              className="turret-outer-glow"
              style={{
                background: `radial-gradient(circle, ${activeColor.glowRgba} 0%, transparent 70%)`,
              }}
              aria-hidden="true"
            />

            <button
              id="energy-core-tap-btn"
              type="button"
              className={`energy-core-btn custom-themed-core ${isPressing ? 'pressing' : ''}`}
              style={{
                background: isPaused
                  ? undefined
                  : `radial-gradient(circle at 34% 26%, #ffffff 0%, ${activeColor.primaryHex} 38%, ${activeColor.secondaryHex} 88%)`,
                boxShadow: isPaused
                  ? undefined
                  : `0 0 52px ${activeColor.glowRgba}, 0 18px 46px rgba(0, 0, 0, 0.62), inset 0 3px 10px rgba(255, 255, 255, 0.8)`,
              }}
              disabled={isPaused}
              onPointerDown={handlePointerDown}
              onClick={handleKeyClick}
              aria-label="Tap untuk Share Energy ke layar utama"
            >
              <span className="core-selected-emote" aria-hidden="true">
                {selectedEmote}
              </span>
              <span className="core-btn-title">
                {isPaused
                  ? 'STANDBY'
                  : user
                    ? 'SHARE ENERGY'
                    : 'MASUK & SHARE'}
              </span>
              <span className="core-btn-hint">
                {isPaused
                  ? 'Menunggu aba-aba MC'
                  : user
                    ? `Tap cepat! (${activeColor.label})`
                    : 'Login Gmail & Isi Nama Asli'}
              </span>

              <div className="spark-layer" aria-hidden="true">
                {particles.map((pt) => (
                  <React.Fragment key={pt.id}>
                    <span
                      className="tap-shockwave"
                      style={{
                        left: `${pt.x}px`,
                        top: `${pt.y}px`,
                        borderColor: activeColor.coreHex,
                      }}
                    />
                    <span
                      className="floating-spark"
                      style={{ left: `${pt.x}px`, top: `${pt.y}px` }}
                    >
                      {pt.emote} +1
                    </span>
                  </React.Fragment>
                ))}
              </div>
            </button>
          </div>

          <div className="combo-readout" aria-live="polite">
            {!user ? (
              <button
                id="attendee-inline-signin-btn"
                type="button"
                className="primary-btn"
                style={{ padding: '0.72rem 1.45rem' }}
                onClick={onRequestSignIn}
              >
                Masuk dengan Gmail &amp; Isi Nama Asli
              </button>
            ) : comboStreak >= 2 ? (
              <div
                className="overdrive-pill"
                style={{
                  borderColor: activeColor.primaryHex,
                  background: 'rgba(4, 14, 32, 0.85)',
                }}
              >
                <span
                  className="overdrive-count"
                  style={{ color: activeColor.primaryHex }}
                >
                  {selectedEmote} {comboStreak}x
                </span>
                <span className="overdrive-label">{overdriveLabel}</span>
              </div>
            ) : (
              <span>
                Sinar <strong style={{ color: activeColor.primaryHex }}>{activeColor.label}</strong>{' '}
                &amp; emot <strong>{selectedEmote}</strong> Anda akan terbang langsung ke Layar 4K!
              </span>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
