import React from 'react';
import { Volume2, X } from 'lucide-react';
import { BOARD_SKINS, BoardSkinId } from '../engine/boardThemes';
import { SOUND_PACKS, SoundPackId } from '../utils/sound';
import { PieceIcon, PieceStyle } from './PieceArt';

interface BoardSkinModalProps {
  open: boolean;
  boardSkin: BoardSkinId;
  soundPack: SoundPackId;
  pieceStyle: PieceStyle;
  onSelectBoardSkin: (id: BoardSkinId) => void;
  onSelectSoundPack: (id: SoundPackId) => void;
  onClose: () => void;
}

export const BoardSkinModal: React.FC<BoardSkinModalProps> = ({
  open,
  boardSkin,
  soundPack,
  pieceStyle,
  onSelectBoardSkin,
  onSelectSoundPack,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Board skin and sound settings"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 62,
        background: 'rgba(2, 6, 18, 0.72)',
        backdropFilter: 'blur(8px)',
        display: 'grid',
        placeItems: 'center',
        padding: '16px',
        overflowY: 'auto',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="eos-glass"
        style={{
          borderRadius: '20px',
          padding: '22px',
          maxWidth: '520px',
          width: '100%',
          boxShadow: 'var(--shadow)',
          margin: 'auto',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>Board, Pieces &amp; Sound</h3>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Darker side always moves first · Pick your arena feel
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close board style settings"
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

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '9px', marginBottom: '16px' }}>
          {BOARD_SKINS.map((skin) => {
            const active = boardSkin === skin.id;
            return (
              <button
                key={skin.id}
                onClick={() => onSelectBoardSkin(skin.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '10px 12px',
                  borderRadius: '13px',
                  border: active ? '1.5px solid var(--emerald-bright)' : '1px solid var(--border)',
                  background: active ? 'var(--emerald-soft)' : 'var(--bg-elev)',
                  color: 'var(--text)',
                  textAlign: 'left',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.86rem' }}>{skin.name}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', lineHeight: 1.3, marginTop: '2px' }}>
                    {skin.firstSide.label} (1st) vs {skin.secondSide.label}
                  </div>
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '2px',
                    padding: '4px 6px',
                    borderRadius: '10px',
                    background: `radial-gradient(circle, ${skin.boardInner}, ${skin.boardOuter})`,
                    border: `1px solid ${skin.gutterStroke}`,
                    flexShrink: 0,
                  }}
                >
                  <PieceIcon type="SU" side="red" pieceStyle={pieceStyle} boardSkin={skin.id} size={24} />
                  <PieceIcon type="CH" side="blue" pieceStyle={pieceStyle} boardSkin={skin.id} size={24} />
                </div>
              </button>
            );
          })}
        </div>

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 800, marginBottom: '8px' }}>
            <Volume2 size={14} color="var(--emerald-bright)" /> Sound Pack
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '7px' }}>
            {SOUND_PACKS.map((p) => {
              const active = soundPack === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => onSelectSoundPack(p.id)}
                  style={{
                    padding: '8px 9px',
                    borderRadius: '10px',
                    border: active ? '1.5px solid var(--gold)' : '1px solid var(--border)',
                    background: active ? 'var(--gold-soft)' : 'var(--bg-elev)',
                    color: 'var(--text)',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.78rem' }}>{p.name}</div>
                  <div style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>{p.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
