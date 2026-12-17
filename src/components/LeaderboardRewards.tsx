import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ConferenceParticipant,
  ConferenceSession,
  RankedParticipant,
} from '../types/conference';
import { exportLeaderboardToCsv } from '../firebase/conferenceService';

interface LeaderboardRewardsProps {
  user: User | null;
  session: ConferenceSession;
  participants: ConferenceParticipant[];
  onRequestSignIn: () => void;
}

export const LeaderboardRewards: React.FC<LeaderboardRewardsProps> = ({
  user,
  session,
  participants,
  onRequestSignIn,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const totalEnergy = useMemo(
    () => participants.reduce((sum, p) => sum + p.energySent, 0),
    [participants]
  );
  const totalClicks = useMemo(
    () => participants.reduce((sum, p) => sum + p.clickCount, 0),
    [participants]
  );

  const rankedList: RankedParticipant[] = useMemo(() => {
    return participants.map((p, idx) => ({
      ...p,
      rank: idx + 1,
      sharePercent: totalEnergy > 0 ? (p.energySent / totalEnergy) * 100 : 0,
    }));
  }, [participants, totalEnergy]);

  const filteredList = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return rankedList;
    return rankedList.filter(
      (p) =>
        p.realName.toLowerCase().includes(q) ||
        p.organization.toLowerCase().includes(q)
    );
  }, [rankedList, searchTerm]);

  const topThree = rankedList.slice(0, 3);
  const avgEnergy =
    participants.length > 0 ? Math.round(totalEnergy / participants.length) : 0;

  return (
    <section aria-label="Statistik Akhir dan Pemenang Reward">
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '1rem',
          flexWrap: 'wrap',
          marginBottom: '1.4rem',
        }}
      >
        <div>
          <h1 className="hero-heading" style={{ marginBottom: '0.35rem' }}>
            Statistik Pengiriman Energy &amp; Pemenang Reward
          </h1>
          <p className="hero-subtitle" style={{ marginBottom: 0 }}>
            Rekapitulasi kontributor klik &amp; pengiriman energi terbanyak pada{' '}
            <strong>{session.eventTitle}</strong> (Ronde #{session.roundNumber}) untuk penentuan{' '}
            <strong>{session.rewardTitle}</strong>.
          </p>
        </div>

        {user && participants.length > 0 ? (
          <button
            id="export-csv-btn"
            type="button"
            className="ghost-btn"
            onClick={() =>
              exportLeaderboardToCsv(
                participants,
                session.eventTitle,
                session.roundNumber
              )
            }
          >
            Unduh Rekap Pemenang (.csv)
          </button>
        ) : null}
      </div>

      {!user ? (
        <div className="surface-card" style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }}>
          <h2 style={{ fontFamily: 'var(--font-display)', marginTop: 0 }}>
            Masuk untuk Melihat Klasemen &amp; Statistik Lengkap
          </h2>
          <p style={{ color: 'var(--text-secondary)', maxWidth: '520px', margin: '0 auto 1.4rem' }}>
            Data nama asli peserta dan perolehan klik/energy diamankan khusus bagi peserta serta
            panitia acara yang telah masuk.
          </p>
          <button
            id="leaderboard-signin-btn"
            type="button"
            className="primary-btn"
            onClick={onRequestSignIn}
          >
            Masuk dengan Google
          </button>
        </div>
      ) : (
        <>
          <div className="kpi-strip">
            <div className="surface-card" style={{ padding: '1.15rem 1.25rem' }}>
              <span className="metric-tile-label">Total Energy Terkumpul</span>
              <span className="metric-tile-value gold">
                {totalEnergy.toLocaleString('id-ID')}
              </span>
            </div>
            <div className="surface-card" style={{ padding: '1.15rem 1.25rem' }}>
              <span className="metric-tile-label">Total Klik Peserta</span>
              <span className="metric-tile-value">
                {totalClicks.toLocaleString('id-ID')}
              </span>
            </div>
            <div className="surface-card" style={{ padding: '1.15rem 1.25rem' }}>
              <span className="metric-tile-label">Jumlah Peserta Tercatat</span>
              <span className="metric-tile-value">
                {participants.length.toLocaleString('id-ID')}
              </span>
            </div>
            <div className="surface-card" style={{ padding: '1.15rem 1.25rem' }}>
              <span className="metric-tile-label">Rata-rata Energy / Peserta</span>
              <span className="metric-tile-value">{avgEnergy.toLocaleString('id-ID')}</span>
            </div>
          </div>

          {topThree.length > 0 ? (
            <div className="podium-grid" aria-label="Podium 3 Pengirim Energi Terbanyak">
              {topThree.map((winner) => (
                <article
                  key={winner.participantId}
                  className={`podium-card ${winner.rank === 1 ? 'rank-1' : ''}`}
                >
                  <span className="podium-medal">
                    {winner.rank === 1
                      ? 'JUARA #1 — PERAIH REWARD UTAMA'
                      : `PERINGKAT #${winner.rank}`}
                  </span>
                  <div
                    className="avatar-circle"
                    style={{ margin: '0 auto', width: '54px', height: '54px', fontSize: '1.1rem' }}
                  >
                    {winner.avatarInitials}
                  </div>
                  <h2 className="podium-name">{winner.realName}</h2>
                  <p className="podium-org">
                    {winner.organization || 'Peserta Conference'}
                  </p>
                  <div className="podium-energy">
                    {winner.energySent.toLocaleString('id-ID')} Energy
                  </div>
                  <div className="podium-clicks">
                    {winner.clickCount.toLocaleString('id-ID')} klik ({winner.sharePercent.toFixed(1)}%
                    kontribusi)
                  </div>
                </article>
              ))}
            </div>
          ) : null}

          <div className="surface-card">
            <div className="table-toolbar">
              <h2
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.15rem',
                }}
              >
                Daftar Peringkat Seluruh Peserta
              </h2>

              <input
                id="leaderboard-search-input"
                type="search"
                className="text-input"
                style={{ maxWidth: '280px' }}
                placeholder="Cari nama asli atau divisi..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {filteredList.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', margin: '1rem 0' }}>
                {participants.length === 0
                  ? 'Belum ada pengiriman energi pada ronde ini.'
                  : 'Tidak ditemukan peserta dengan kata kunci tersebut.'}
              </p>
            ) : (
              <div className="ranking-table-wrap">
                <table className="ranking-table">
                  <thead>
                    <tr>
                      <th>Peringkat</th>
                      <th>Nama Asli Peserta</th>
                      <th>Instansi / Divisi</th>
                      <th>Total Klik</th>
                      <th>Total Energy</th>
                      <th>Kontribusi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredList.map((row) => {
                      const isMe = user.uid === row.ownerId;
                      return (
                        <tr
                          key={row.participantId}
                          className={isMe ? 'is-current-user' : ''}
                        >
                          <td className="mono-num" style={{ fontWeight: 700 }}>
                            #{row.rank}
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                              <span
                                className="avatar-circle"
                                style={{ width: '32px', height: '32px', fontSize: '0.76rem' }}
                              >
                                {row.avatarInitials}
                              </span>
                              <div>
                                <div style={{ fontWeight: 600 }}>
                                  {row.realName}{' '}
                                  {isMe ? (
                                    <span
                                      style={{
                                        fontSize: '0.73rem',
                                        color: 'var(--gold-bright)',
                                        marginLeft: '0.3rem',
                                      }}
                                    >
                                      (Anda)
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td style={{ color: 'var(--text-secondary)' }}>
                            {row.organization || '-'}
                          </td>
                          <td className="mono-num">
                            {row.clickCount.toLocaleString('id-ID')}
                          </td>
                          <td
                            className="mono-num"
                            style={{ fontWeight: 700, color: 'var(--gold-bright)' }}
                          >
                            {row.energySent.toLocaleString('id-ID')}
                          </td>
                          <td className="mono-num">
                            {row.sharePercent.toFixed(1)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
};
