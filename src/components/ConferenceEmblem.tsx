import React from 'react';
import { LogoPreset, LogoType } from '../types/conference';

interface ConferenceEmblemProps {
  logoType: LogoType;
  logoPreset: LogoPreset;
  logoCustomUrl: string;
  logoLabel: string;
}

export const ConferenceEmblem: React.FC<ConferenceEmblemProps> = ({
  logoType,
  logoPreset,
  logoCustomUrl,
  logoLabel,
}) => {
  if (logoType === 'custom' && logoCustomUrl) {
    return (
      <>
        <img
          src={logoCustomUrl}
          alt={logoLabel || 'Logo Acara Conference'}
          className="custom-logo-img"
        />
        {logoLabel ? <span className="logo-wordmark">{logoLabel}</span> : null}
      </>
    );
  }

  return (
    <>
      {logoPreset === 'nexus' ? (
        <svg width="136" height="136" viewBox="0 0 136 136" fill="none" aria-hidden="true">
          <polygon
            points="68,10 120,40 120,96 68,126 16,96 16,40"
            stroke="#F2B636"
            strokeWidth="3.5"
            fill="rgba(242, 182, 54, 0.08)"
          />
          <polygon
            points="68,28 104,49 104,87 68,108 32,87 32,49"
            stroke="#FDE08D"
            strokeWidth="2.2"
            fill="rgba(242, 182, 54, 0.16)"
          />
          <circle cx="68" cy="68" r="16" fill="#F2B636" />
          <line x1="68" y1="10" x2="68" y2="52" stroke="#FDE08D" strokeWidth="2.5" />
          <line x1="120" y1="96" x2="82" y2="76" stroke="#FDE08D" strokeWidth="2.5" />
          <line x1="16" y1="96" x2="54" y2="76" stroke="#FDE08D" strokeWidth="2.5" />
        </svg>
      ) : logoPreset === 'horizon' ? (
        <svg width="136" height="136" viewBox="0 0 136 136" fill="none" aria-hidden="true">
          <circle
            cx="68"
            cy="68"
            r="54"
            stroke="#F2B636"
            strokeWidth="3.2"
            fill="rgba(242, 182, 54, 0.07)"
          />
          <path
            d="M24 80C38 62 52 54 68 54C84 54 98 62 112 80"
            stroke="#FDE08D"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M34 94C46 82 57 76 68 76C79 76 90 82 102 94"
            stroke="#36C5D3"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="68" cy="40" r="11" fill="#F2B636" />
        </svg>
      ) : (
        <svg width="136" height="136" viewBox="0 0 136 136" fill="none" aria-hidden="true">
          <circle
            cx="68"
            cy="68"
            r="54"
            stroke="#F2B636"
            strokeWidth="3"
            fill="rgba(242, 182, 54, 0.08)"
          />
          <circle
            cx="68"
            cy="68"
            r="39"
            stroke="#FDE08D"
            strokeWidth="1.8"
            strokeDasharray="6 6"
          />
          <path
            d="M73 25L41 72H66L63 111L95 64H70L73 25Z"
            fill="#F2B636"
            stroke="#FFF4D2"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      )}
      <span className="logo-wordmark">{logoLabel || 'CONFERENCE 2026'}</span>
    </>
  );
};
