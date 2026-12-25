import React from 'react';
import { BoardSkinId } from '../engine/boardThemes';
import { PIECE_DEFS, PIECE_ORDER, PieceType, Side } from '../engine/eos';
import { PieceIcon, PieceStyle } from './PieceArt';

const RANKS = [
  { piece: 'Steward', pts: 1, range: '< 700' },
  { piece: 'Minister', pts: 2, range: '700–899' },
  { piece: 'Deacon', pts: 3, range: '900–1099' },
  { piece: 'Archer', pts: 4, range: '1100–1299' },
  { piece: 'Viceroy', pts: 5, range: '1300–1499' },
  { piece: 'Chancellor', pts: 6, range: '1500–1699' },
  { piece: 'Supremo', pts: 7, range: '1700+' },
];

export const MiniPieceToken: React.FC<{
  type: PieceType;
  side?: Side;
  pieceStyle?: PieceStyle;
  boardSkin?: BoardSkinId;
  size?: number;
}> = ({ type, side = 'red', pieceStyle = 'figurine', boardSkin = 'classic', size = 34 }) => (
  <PieceIcon type={type} side={side} pieceStyle={pieceStyle} boardSkin={boardSkin} size={size} />
);

export const RulesPanel: React.FC<{ pieceStyle?: PieceStyle }> = ({
  pieceStyle = 'figurine',
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '0.84rem', lineHeight: 1.55 }}>
      <div>
        <div
          style={{
            fontSize: '0.72rem',
            fontWeight: 800,
            letterSpacing: '0.08em',
            color: 'var(--gold)',
            textTransform: 'uppercase',
            marginBottom: '8px',
          }}
        >
          The Seventeen (17 per side)
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {PIECE_ORDER.map((code) => {
            const def = PIECE_DEFS[code];
            const advFirst = [1, 2, 3, 4].filter((d) => !def.attackSteps.includes(d)).join(', ');
            const advLater = [1, 2, 3].filter((d) => !def.attackSteps.includes(d)).join(', ');
            return (
              <div
                key={code}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '7px 10px',
                  borderRadius: '11px',
                  background: 'var(--bg-elev)',
                  border: '1px solid var(--border)',
                }}
              >
                <MiniPieceToken type={code} pieceStyle={pieceStyle} size={34} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700 }}>{def.name}</span>
                    <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--gold)', fontWeight: 700 }}>
                      {def.points}pt · ×{def.count}
                    </span>
                  </div>
                  <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Atk {def.stepLabel} · Rng {def.captureRange} · Adv {advFirst} ({advLater})
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          padding: '12px',
          borderRadius: '12px',
          background: 'var(--bg-elev)',
          border: '1px solid var(--border)',
          color: 'var(--text-muted)',
        }}
      >
        <div
          style={{
            fontSize: '0.72rem',
            fontWeight: 800,
            letterSpacing: '0.08em',
            color: 'var(--gold)',
            textTransform: 'uppercase',
          }}
        >
          Core Rules
        </div>
        <p style={{ margin: 0 }}>
          Move along connecting circles one diagonal step at a time. Moves may bend and jump over pieces, ending on an empty circle.
        </p>
        <p style={{ margin: 0 }}>
          <strong style={{ color: 'var(--text)' }}>Attack move:</strong> travel exact attack steps, then capture every enemy at exact range along clear straight diagonals.
        </p>
        <p style={{ margin: 0 }}>
          <strong style={{ color: 'var(--text)' }}>Capture &amp; move:</strong> if an enemy is already in range, capture first, then make your compulsory attack move and optionally capture again.
        </p>
        <p style={{ margin: 0 }}>
          <strong style={{ color: 'var(--text)' }}>Advance move:</strong> travel another distance (up to 4 first move, 3 later) to reposition without capturing.
        </p>
        <p style={{ margin: 0 }}>
          Win by capturing the enemy <strong style={{ color: 'var(--text)' }}>Supremo</strong> or leaving it alone (<strong style={{ color: 'var(--text)' }}>Solitude</strong>).
        </p>
      </div>

      <div>
        <div
          style={{
            fontSize: '0.72rem',
            fontWeight: 800,
            letterSpacing: '0.08em',
            color: 'var(--gold)',
            textTransform: 'uppercase',
            marginBottom: '6px',
          }}
        >
          Kristel Rank Tiers
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px', fontSize: '0.76rem' }}>
          {RANKS.map((r) => (
            <div
              key={r.piece}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '5px 8px',
                borderRadius: '8px',
                background: 'var(--bg-elev)',
                border: '1px solid var(--border)',
              }}
            >
              <span>{r.piece}</span>
              <span className="mono" style={{ color: 'var(--text-muted)' }}>{r.range}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
