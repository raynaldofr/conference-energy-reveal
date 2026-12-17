import React from 'react';
import { LogoPreset, LogoType } from '../types/conference';

interface ConferenceEmblemProps {
  logoType: LogoType;
  logoPreset: LogoPreset;
  logoCustomUrl: string;
  logoLabel?: string;
  renderMode?: 'hologram' | 'materialized';
}

/**
 * Renders the surgically cleaned transparent ASO Tegal 52 shield (/aso-tegal-52.png).
 * Automatically ignores legacy opaque JPEG custom uploads that had black square backgrounds
 * so the shield always floats cleanly with zero black box.
 */
export const ConferenceEmblem: React.FC<ConferenceEmblemProps> = ({
  logoType,
  logoPreset,
  logoCustomUrl,
  logoLabel,
  renderMode = 'materialized',
}) => {
  const isCleanCustom =
    logoType === 'custom' &&
    Boolean(logoCustomUrl) &&
    !logoCustomUrl.startsWith('data:image/jpeg');

  const imageSrc = isCleanCustom ? logoCustomUrl : '/aso-tegal-52.png';

  const presetClass =
    logoPreset === 'nexus'
      ? 'aura-cyan'
      : logoPreset === 'horizon'
        ? 'aura-dawn'
        : 'aura-royal';

  return (
    <div className={`emblem-carrier ${renderMode} ${presetClass}`}>
      <img
        src={imageSrc}
        alt={logoLabel || 'ASO Tegal 52 — Team Tegal Make History'}
        className="tegal-crest-img"
        draggable={false}
      />
    </div>
  );
};
