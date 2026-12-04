import React from 'react';

/**
 * Official Vanguard Safety Shoes VG Shield icon (from Vanguard Invoice PDF).
 */
export const VanguardShieldIcon: React.FC<{ className?: string }> = ({
  className = 'w-10 h-10',
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 120 132"
    fill="none"
    className={className}
    aria-label="Vanguard VG Logo"
  >
    <path
      d="M60 4C43 4 25 8 10 14V56C10 92 34 116 60 128C86 116 110 92 110 56V14C95 8 77 4 60 4Z"
      fill="#55689F"
    />
    <path
      d="M60 10C45 10 29 13.5 16 18.8V56C16 88 37 109.5 60 120.5C83 109.5 104 88 104 56V18.8C91 13.5 75 10 60 10Z"
      fill="#55689F"
      stroke="#D6E0F0"
      strokeWidth="3.2"
    />
    <text
      x="60"
      y="75"
      textAnchor="middle"
      fill="#FFFFFF"
      fontFamily="Arial, Helvetica, sans-serif"
      fontWeight="900"
      fontSize="42"
      letterSpacing="1"
    >
      VG
    </text>
  </svg>
);

/**
 * Raw SVG string for printable A4 PDF letterhead (VG Shield + VANGUARD SAFETY PRIORITY).
 */
export const VANGUARD_PDF_LOGO_SVG = `<div style="display:inline-flex;align-items:center;gap:12px;">
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 132" width="54" height="60" fill="none" style="flex-shrink:0;">
    <path d="M60 4C43 4 25 8 10 14V56C10 92 34 116 60 128C86 116 110 92 110 56V14C95 8 77 4 60 4Z" fill="#55689F"/>
    <path d="M60 10C45 10 29 13.5 16 18.8V56C16 88 37 109.5 60 120.5C83 109.5 104 88 104 56V18.8C91 13.5 75 10 60 10Z" fill="#55689F" stroke="#D6E0F0" stroke-width="3.2"/>
    <text x="60" y="75" text-anchor="middle" fill="#FFFFFF" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="42" letter-spacing="1">VG</text>
  </svg>
  <div style="text-align:center;line-height:1.15;">
    <div style="font-family:Arial,Helvetica,sans-serif;font-size:25px;font-weight:400;letter-spacing:3.5px;color:#474B52;">VANGUARD</div>
    <div style="font-family:Arial,Helvetica,sans-serif;font-size:10.5px;font-weight:700;letter-spacing:2.4px;color:#646A73;margin-top:3px;">SAFETY PRIORITY</div>
  </div>
</div>`;
