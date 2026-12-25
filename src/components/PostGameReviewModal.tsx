import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import { BoardSkinId } from '../engine/boardThemes';
import { GameSnapshot, PIECE_DEFS, SPOT_BY_KEY } from '../engine/eos';
import { evaluateBoardAdvantage } from '../engine/kristel';
import { EosBoard } from './EosBoard';
import { PieceStyle } from './PieceArt';

interface PostGameReviewModalProps {
  open: boolean;
  title: string;
  snapshots: GameSnapshot[];
  pieceStyle: PieceStyle;
  boardSkin: BoardSkinId;
  onClose: () => void;
}

export const PostGameReviewModal: React.FC<PostGameReviewModalProps> = ({
  open,
  title,
  snapshots,
  pieceStyle,
  boardSkin,
  onClose,
}) => {
  const [idx, setIdx] = useState(0);

  const analysis = useMemo(() => {
    return snapshots.map((snap, i) => {
      const ev = evaluateBoardAdvantage(snap.pieces, snap.turn);
      const prevEv = i > 0 ? evaluateBoardAdvantage(snapshots[i - 1].pieces, snapshots[i - 1].turn) : ev;
      const swing = ev.redScore - prevEv.redScore;
      let tag = 'Balanced';
      if (Math.abs(swing) >= 3.2) {
        tag = 'Big Tactical Swing!';
      } else if (Math.abs(swing) >= 1.5) {
        tag = 'Momentum Shift';
      }
      const lastEntry = snap.moves[0];
      return {
        ev,
        tag,
        moveText: lastEntry
          ? `${PIECE_DEFS[lastEntry.pieceType].code} ${lastEntry.fromCoord ?? ''}${lastEntry.toCoord ? `→${lastEntry.toCoord}` : lastEntry.capturedCoord ? `×${lastEntry.capturedCoord}` : ''}`
          : 'Opening Position',
      };
    });
  }, [snapshots]);

  if (!open || snapshots.length === 0) return null;

  const safeIdx = Math.min(idx, snapshots.length - 1);
  const currentSnap = snapshots[safeIdx];
  const currentInfo = analysis[safeIdx];
  const lastMoveSpot = currentSnap.lastMove ? SPOT_BY_KEY.get(currentSnap.lastMove.toKey) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Post-game tactical review"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 66,
        background: 'rgba(2, 6, 18, 0.78)',
        backdropFilter: 'blur(8px)',
        display: 'grid',
        placeItems: 'center',
        padding: '14px',
        overflowY: 'auto',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="eos-glass"
        style={{
          borderRadius: '20px',
          padding: '18px',
          maxWidth: '760px',
          width: '100%',
          boxShadow: 'var(--shadow)',
          margin: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sparkles size={16} color="var(--emerald-bright)" />
            <strong style={{ fontSize: '1rem' }}>Game Review · {title}</strong>
          </div>
          <button
            onClick={onClose}
            aria-label="Close review"
            style={{
              background: 'var(--bg-elev)',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              width: '30px',
              height: '30px',
              display: 'grid',
              placeItems: 'center',
              color: 'var(--text-muted)',
            }}
          >
            <X size={15} />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.8rem' }}>
          <span className="mono" style={{ color: 'var(--emerald-bright)', fontWeight: 800 }}>
            Move {safeIdx + 1}/{snapshots.length} · {currentInfo.moveText}
            {lastMoveSpot ? ` (${lastMoveSpot.coord})` : ''}
          </span>
          <span className="mono" style={{ color: 'var(--gold)', fontWeight: 700 }}>
            Eval {currentInfo.ev.label} · {currentInfo.tag}
          </span>
        </div>

        <div style={{ height: '5px', borderRadius: '999px', overflow: 'hidden', background: '#2c4fa8', display: 'flex' }}>
          <div style={{ width: `${currentInfo.ev.redPct}%`, background: '#b91c2c', transition: 'width 200ms ease' }} />
        </div>

        <EosBoard
          pieces={currentSnap.pieces}
          selectedPieceId={null}
          lastMove={currentSnap.lastMove}
          attackKeys={new Set()}
          advanceKeys={new Set()}
          capturableTargetIds={new Set()}
          pieceStyle={pieceStyle}
          boardSkin={boardSkin}
          interactive={false}
        />

        <div style={{ display: 'flex', gap: '8px', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            onClick={() => setIdx((v) => Math.max(0, v - 1))}
            disabled={safeIdx === 0}
            className="eos-pill-btn"
            style={{ padding: '8px 14px', opacity: safeIdx === 0 ? 0.45 : 1 }}
          >
            <ChevronLeft size={15} /> Prev
          </button>
          <input
            type="range"
            min={0}
            max={Math.max(0, snapshots.length - 1)}
            value={safeIdx}
            onChange={(e) => setIdx(Number(e.target.value))}
            style={{ flex: 1 }}
          />
          <button
            onClick={() => setIdx((v) => Math.min(snapshots.length - 1, v + 1))}
            disabled={safeIdx >= snapshots.length - 1}
            className="eos-pill-btn"
            style={{ padding: '8px 14px', opacity: safeIdx >= snapshots.length - 1 ? 0.45 : 1 }}
          >
            Next <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};
