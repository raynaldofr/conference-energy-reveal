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
 * Renders the official ASO Tegal 52 crest (/aso-tegal-52.png) by default across presets
 * (with subtle aura variations per preset) or an organizer-uploaded custom logo image.
 */
export const ConferenceEmblem: React.FC<ConferenceEmblemProps> = ({
  logoType,
  logoPreset,
  logoCustomUrl,
  logoLabel,
  renderMode = 'materialized',
}) => {
  const imageSrc =
    logoType === 'custom' && logoCustomUrl ? logoCustomUrl : '/aso-tegal-52.png';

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
