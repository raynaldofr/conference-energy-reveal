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
 * Renders the official native-transparent ASO Tegal 52 PNG (/aso-tegal-52-official.png).
 * Automatically ignores legacy opaque JPEG/WebP custom uploads from earlier tests
 * that contained black square backgrounds.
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
    !logoCustomUrl.startsWith('data:image/jpeg') &&
    !logoCustomUrl.startsWith('data:image/webp');

  const imageSrc = isCleanCustom ? logoCustomUrl : '/aso-tegal-52-official.png';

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
