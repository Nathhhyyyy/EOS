import React from 'react';
import { BoardSkinId, getBoardSkin } from '../engine/boardThemes';
import { PIECE_DEFS, PieceType, Side } from '../engine/eos';

export type PieceStyle = 'figurine' | 'disc';

interface PieceArtProps {
  type: PieceType;
  side: Side;
  pieceStyle?: PieceStyle;
  boardSkin?: BoardSkinId;
  isSelected?: boolean;
  isHighlighted?: boolean;
  showLabels?: boolean;
  uid?: string;
}

/**
 * Exact bilateral SVG paths matching the official EOS piece silhouettes
 * (each centered on x=0, spanning roughly y=-21 to y=18.5, x=-11.5 to +11.5).
 */
const OUTER_PATHS: Record<PieceType, string> = {
  // Supremo: serrated crown top, 1 upper collar, 2 mid collars, 1 lower collar + flared base
  SU: [
    'M -5.4 -20.2',
    'L -3.6 -21.6 L -1.8 -20.2 L 0 -21.6 L 1.8 -20.2 L 3.6 -21.6 L 5.4 -20.2',
    'L 6.4 -16.8 L 4.6 -14.2',
    'C 7.6 -14.2, 8.0 -10.8, 4.4 -10.8',
    'L 4.2 -5.8',
    'C 8.8 -5.8, 9.0 -2.4, 5.2 -2.4',
    'C 9.2 -2.2, 9.4 +1.2, 4.6 +1.2',
    'L 4.6 +4.8',
    'C 9.8 +4.8, 10.2 +8.8, 6.2 +9.0',
    'C 9.8 +11.8, 11.4 +15.2, 11.2 +17.6',
    'Q 11.0 +18.6, 9.6 +18.6',
    'L -9.6 +18.6',
    'Q -11.0 +18.6, -11.2 +17.6',
    'C -11.4 +15.2, -9.8 +11.8, -6.2 +9.0',
    'C -10.2 +8.8, -9.8 +4.8, -4.6 +4.8',
    'L -4.6 +1.2',
    'C -9.4 +1.2, -9.2 -2.2, -5.2 -2.4',
    'C -9.0 -2.4, -8.8 -5.8, -4.2 -5.8',
    'L -4.4 -10.8',
    'C -8.0 -10.8, -7.6 -14.2, -4.6 -14.2',
    'L -6.4 -16.8 Z',
  ].join(' '),

  // Chancellor: flared chalice head, 3 stacked upper rings, waist, 2 lower rings + base
  CH: [
    'M -6.8 -20.8 L 6.8 -20.8',
    'L 4.4 -14.8',
    'C 8.4 -14.8, 8.6 -11.4, 5.0 -11.2',
    'C 8.8 -11.0, 9.0 -7.6, 5.4 -7.4',
    'C 9.2 -7.2, 9.4 -3.8, 4.4 -3.6',
    'L 4.4 -1.2',
    'C 9.6 -1.2, 9.8 +2.4, 5.6 +2.6',
    'C 10.2 +2.8, 10.4 +6.8, 6.2 +7.2',
    'C 9.8 +10.2, 11.4 +14.8, 11.2 +17.6',
    'Q 11.0 +18.6, 9.6 +18.6',
    'L -9.6 +18.6',
    'Q -11.0 +18.6, -11.2 +17.6',
    'C -11.4 +14.8, -9.8 +10.2, -6.2 +7.2',
    'C -10.4 +6.8, -10.2 +2.8, -5.6 +2.6',
    'C -9.8 +2.4, -9.6 -1.2, -4.4 -1.2',
    'L -4.4 -3.6',
    'C -9.4 -3.8, -9.2 -7.2, -5.4 -7.4',
    'C -9.0 -7.6, -8.8 -11.0, -5.0 -11.2',
    'C -8.6 -11.4, -8.4 -14.8, -4.4 -14.8 Z',
  ].join(' '),

  // Viceroy: tall V-fork twin horns, 2 upper rings, waist, 2 lower rings + base
  VR: [
    'M -6.2 -21.2 L -3.6 -21.2 L 0 -13.6 L 3.6 -21.2 L 6.2 -21.2',
    'L 6.4 -13.2',
    'C 8.4 -13.0, 8.6 -10.0, 5.6 -9.8',
    'C 9.2 -9.4, 9.4 -5.8, 4.4 -5.4',
    'L 4.4 -1.4',
    'C 9.4 -1.2, 9.6 +2.4, 5.6 +2.6',
    'C 10.2 +2.8, 10.4 +6.8, 6.2 +7.2',
    'C 9.8 +10.2, 11.4 +14.8, 11.2 +17.6',
    'Q 11.0 +18.6, 9.6 +18.6',
    'L -9.6 +18.6',
    'Q -11.0 +18.6, -11.2 +17.6',
    'C -11.4 +14.8, -9.8 +10.2, -6.2 +7.2',
    'C -10.4 +6.8, -10.2 +2.8, -5.6 +2.6',
    'C -9.6 +2.4, -9.4 -1.2, -4.4 -1.4',
    'L -4.4 -5.4',
    'C -9.4 -5.8, -9.2 -9.4, -5.6 -9.8',
    'C -8.6 -10.0, -8.4 -13.0, -6.4 -13.2 Z',
  ].join(' '),

  // Archer: sharp spearhead / arrowhead top with 3 tiered collars, pinched waist, 1 lower collar + base
  AR: [
    'M 0 -21.6',
    'C 2.8 -18.2, 4.6 -15.6, 5.2 -14.2',
    'C 8.2 -14.0, 8.4 -10.8, 5.4 -10.6',
    'C 8.8 -10.4, 9.0 -6.8, 5.6 -6.6',
    'C 9.4 -6.4, 9.6 -2.4, 3.8 -2.0',
    'L 3.8 +2.4',
    'C 9.6 +2.6, 9.8 +6.8, 5.8 +7.2',
    'C 9.6 +10.0, 11.4 +14.6, 11.2 +17.6',
    'Q 11.0 +18.6, 9.6 +18.6',
    'L -9.6 +18.6',
    'Q -11.0 +18.6, -11.2 +17.6',
    'C -11.4 +14.6, -9.6 +10.0, -5.8 +7.2',
    'C -9.8 +6.8, -9.6 +2.6, -3.8 +2.4',
    'L -3.8 -2.0',
    'C -9.6 -2.4, -9.4 -6.4, -5.6 -6.6',
    'C -9.0 -6.8, -8.8 -10.4, -5.4 -10.6',
    'C -8.4 -10.8, -8.2 -14.0, -5.2 -14.2',
    'C -4.6 -15.6, -2.8 -18.2, 0 -21.6 Z',
  ].join(' '),

  // Deacon: twin flat-topped U-towers, 2 wide upper rings, waist, 1 lower ring + base
  DE: [
    'M -6.2 -20.8 L -2.2 -20.8 L -2.2 -15.0 L 2.2 -15.0 L 2.2 -20.8 L 6.2 -20.8',
    'L 6.6 -14.4',
    'C 9.4 -14.2, 9.6 -10.4, 5.6 -10.2',
    'C 9.6 -10.0, 9.8 -5.8, 4.6 -5.4',
    'L 4.6 +0.2',
    'C 10.0 +0.4, 10.2 +4.8, 6.0 +5.2',
    'C 9.8 +8.8, 11.4 +14.4, 11.2 +17.6',
    'Q 11.0 +18.6, 9.6 +18.6',
    'L -9.6 +18.6',
    'Q -11.0 +18.6, -11.2 +17.6',
    'C -11.4 +14.4, -9.8 +8.8, -6.0 +5.2',
    'C -10.2 +4.8, -10.0 +0.4, -4.6 +0.2',
    'L -4.6 -5.4',
    'C -9.8 -5.8, -9.6 -10.0, -5.6 -10.2',
    'C -9.6 -10.4, -9.4 -14.2, -6.6 -14.4 Z',
  ].join(' '),

  // Minister: distinctive M-shaped top crown, 1 upper collar, smooth neck, 2 lower collars + base
  MI: [
    'M -5.8 -20.8 L -2.4 -20.8 L 0 -17.2 L 2.4 -20.8 L 5.8 -20.8',
    'L 6.2 -13.6',
    'C 9.4 -13.4, 9.6 -9.4, 4.8 -9.0',
    'C 4.0 -5.6, 4.0 -2.4, 4.6 -0.2',
    'C 9.8 0.0, 10.0 +3.6, 5.6 +3.8',
    'C 10.2 +4.0, 10.4 +7.8, 6.2 +8.2',
    'C 9.8 +11.2, 11.4 +15.0, 11.2 +17.6',
    'Q 11.0 +18.6, 9.6 +18.6',
    'L -9.6 +18.6',
    'Q -11.0 +18.6, -11.2 +17.6',
    'C -11.4 +15.0, -9.8 +11.2, -6.2 +8.2',
    'C -10.4 +7.8, -10.2 +4.0, -5.6 +3.8',
    'C -10.0 +3.6, -9.8 0.0, -4.6 -0.2',
    'C -4.0 -2.4, -4.0 -5.6, -4.8 -9.0',
    'C -9.6 -9.4, -9.4 -13.4, -6.2 -13.6 Z',
    'M -3.5 -15.2 L -2.2 -18.0 L -0.9 -15.2 Z',
    'M 0.9 -15.2 L 2.2 -18.0 L 3.5 -15.2 Z',
  ].join(' '),

  // Steward: flared flat-top chalice head, 1 wide upper collar, smooth waist, 1 lower collar + base
  ST: [
    'M -6.6 -19.8 L 6.6 -19.8',
    'L 5.0 -13.2',
    'C 9.8 -13.0, 10.0 -8.2, 4.6 -7.8',
    'C 3.8 -4.4, 3.8 -1.2, 4.6 +0.8',
    'C 10.2 +1.0, 10.4 +5.6, 6.0 +6.0',
    'C 9.8 +9.4, 11.4 +14.4, 11.2 +17.6',
    'Q 11.0 +18.6, 9.6 +18.6',
    'L -9.6 +18.6',
    'Q -11.0 +18.6, -11.2 +17.6',
    'C -11.4 +14.4, -9.8 +9.4, -6.0 +6.0',
    'C -10.4 +5.6, -10.2 +1.0, -4.6 +0.8',
    'C -3.8 -1.2, -3.8 -4.4, -4.6 -7.8',
    'C -10.0 -8.2, -9.8 -13.0, -5.0 -13.2 Z',
  ].join(' '),
};

/**
 * Renders an EOS piece centered around (0, 0) within the board disc.
 */
export const PieceArtGroup: React.FC<PieceArtProps> = React.memo(({
  type,
  side,
  pieceStyle = 'figurine',
  boardSkin = 'classic',
  isSelected = false,
  isHighlighted = false,
  showLabels = false,
  uid = 'p',
}) => {
  const def = PIECE_DEFS[type];
  const skin = getBoardSkin(boardSkin);
  const pal = side === 'red' ? skin.firstSide : skin.secondSide;

  const gradId = `eos-grad-${boardSkin}-${side}-${uid}`;
  const midColor = pal.mid;
  const topColor = pal.top;
  const botColor = pal.bot;
  const outlineColor = isSelected || isHighlighted ? '#fde047' : pal.outline;
  const haloColor = isSelected || isHighlighted ? '#fde047' : pal.halo;

  const dotOffsets =
    def.captureRange === 1
      ? [0]
      : def.captureRange === 2
        ? [-4.2, 4.2]
        : [-7.6, 0, 7.6];

  if (pieceStyle === 'disc') {
    const strokeColor = pal.outline;
    return (
      <g>
        {type === 'SU' && (
          <circle cx={0} cy={0} r={23.5} fill="none" stroke="#e8b62c" strokeWidth={2.6} />
        )}
        <circle
          cx={0}
          cy={0}
          r={20.5}
          fill={midColor}
          stroke={isSelected || isHighlighted ? '#f6dc8a' : strokeColor}
          strokeWidth={isSelected || isHighlighted ? 2.8 : 2}
        />
        <circle
          cx={0}
          cy={0}
          r={16.5}
          fill="none"
          stroke={pal.crest}
          strokeWidth={1.1}
        />
        <text
          x={0}
          y={-7.5}
          textAnchor="middle"
          fill={pal.textColorOnSide}
          opacity={0.9}
          fontSize="8.2"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
        >
          {def.stepLabel}
        </text>
        <text
          x={0}
          y={4.5}
          textAnchor="middle"
          fill={pal.textColorOnSide}
          fontSize="12.5"
          fontWeight="900"
          fontFamily="Inter, sans-serif"
          letterSpacing="0.3"
        >
          {def.code}
        </text>
        {dotOffsets.map((dx, idx) => (
          <circle key={idx} cx={dx} cy={11.2} r={1.75} fill={pal.textColorOnSide} opacity={0.95} />
        ))}
      </g>
    );
  }

  const path = OUTER_PATHS[type];

  return (
    <g>
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={topColor} />
          <stop offset="55%" stopColor={midColor} />
          <stop offset="100%" stopColor={botColor} />
        </linearGradient>
      </defs>

      {/* Supremo outer sovereign gold ring */}
      {type === 'SU' && (
        <circle
          cx={0}
          cy={0}
          r={24.5}
          fill="rgba(232, 182, 44, 0.12)"
          stroke="#ebb938"
          strokeWidth={2.5}
        />
      )}

      {/* Grounding pedestal shadow */}
      <ellipse cx={0} cy={19.6} rx={13} ry={2.4} fill="rgba(0,0,0,0.28)" />

      {/* Larger, high-contrast piece body with crisp bright rim */}
      <g transform="translate(0, -1) scale(1.11)">
        {/* Crisp outer rim halo so silhouettes stay distinct against the circle */}
        <path
          d={path}
          fill="none"
          stroke={haloColor}
          strokeWidth={isSelected || isHighlighted ? 4.2 : 3.1}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Outer totemic piece silhouette */}
        <path
          d={path}
          fill={`url(#${gradId})`}
          fillRule="evenodd"
          stroke={outlineColor}
          strokeWidth={isSelected || isHighlighted ? 1.9 : 1.35}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Clean engraved rank code across pedestal when Labels is enabled */}
        {showLabels && (
          <text
            x={0}
            y={15.6}
            textAnchor="middle"
            fill="#ffffff"
            stroke={pal.strokeText}
            strokeWidth={2.3}
            paintOrder="stroke"
            fontSize="6.7"
            fontWeight="900"
            fontFamily="JetBrains Mono, monospace"
            letterSpacing="0.3"
          >
            {def.code}
          </text>
        )}
      </g>

      {/* Capture-range pips cleanly anchored directly below the flat base */}
      <g transform="translate(0, 22)">
        <rect
          x={-(dotOffsets.length * 4.2 + 3.2)}
          y={-3.3}
          width={(dotOffsets.length * 4.2 + 3.2) * 2}
          height={6.6}
          rx={3.3}
          fill="#11161f"
          stroke="rgba(255,255,255,0.34)"
          strokeWidth={0.75}
        />
        {dotOffsets.map((dx, idx) => (
          <circle key={idx} cx={dx} cy={0} r={1.7} fill="#fde047" />
        ))}
      </g>

      {/* Attack-step badge (1, 2, or 1·2) at top-right */}
      <g transform="translate(15, -15)">
        <rect
          x={type === 'SU' ? -10 : -7.5}
          y={-6.2}
          width={type === 'SU' ? 20 : 15}
          height={12.4}
          rx={6.2}
          fill="#11161f"
          stroke={type === 'SU' ? '#ebb938' : 'rgba(255,255,255,0.55)'}
          strokeWidth={1.1}
        />
        <text
          x={0}
          y={2.6}
          textAnchor="middle"
          fill="#ffffff"
          fontSize="7.8"
          fontWeight="800"
          fontFamily="JetBrains Mono, monospace"
        >
          {def.stepLabel}
        </text>
      </g>
    </g>
  );
});

export const PieceIcon: React.FC<{
  type: PieceType;
  side?: Side;
  pieceStyle?: PieceStyle;
  boardSkin?: BoardSkinId;
  size?: number;
}> = ({ type, side = 'red', pieceStyle = 'figurine', boardSkin = 'classic', size = 34 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-26 -26 52 52"
      aria-hidden="true"
      style={{ flexShrink: 0, overflow: 'visible' }}
    >
      <PieceArtGroup
        type={type}
        side={side}
        pieceStyle={pieceStyle}
        boardSkin={boardSkin}
        uid={`icon-${type}-${side}-${boardSkin}`}
      />
    </svg>
  );
};
