import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Play,
  Sliders,
} from 'lucide-react';
import { BoardSkinId } from '../engine/boardThemes';
import { BOT_ROSTER, BotId } from '../engine/bots';
import { MoveLogEntry, PIECE_DEFS } from '../engine/eos';
import { KRISTEL_TIERS, KristelLevel } from '../engine/kristel';
import { OpponentMode, SideChoice, TIME_PRESETS } from '../engine/matchTypes';
import { ChatMessage } from '../lib/realtimeMatch';
import { BotAvatar } from './BotAvatar';
import { MatchChatPanel } from './MatchChatPanel';
import { PieceStyle } from './PieceArt';
import { RulesPanel } from './RulesPanel';

function groupMovesByTurn(moves: readonly MoveLogEntry[]) {
  const chrono = [...moves].reverse();
  const rows: { num: number; red: MoveLogEntry[]; blue: MoveLogEntry[] }[] = [];
  const byNum = new Map<number, { num: number; red: MoveLogEntry[]; blue: MoveLogEntry[] }>();

  for (const m of chrono) {
    let row = byNum.get(m.moveNumber);
    if (!row) {
      row = { num: m.moveNumber, red: [], blue: [] };
      byNum.set(m.moveNumber, row);
      rows.push(row);
    }
    if (m.side === 'red') row.red.push(m);
    else row.blue.push(m);
  }
  return rows.reverse();
}

function formatShortMove(m: MoveLogEntry): string {
  const abbr = PIECE_DEFS[m.pieceType].code;
  if (m.kind === 'capture') {
    return `${abbr} ×${m.capturedCoord ?? ''}`;
  }
  return `${abbr} ${m.fromCoord}→${m.toCoord}${m.kind === 'advance' ? '~' : ''}`;
}

interface PlayViewDockProps {
  activeTab: 'moves' | 'chat' | 'match' | 'rules';
  moves: readonly MoveLogEntry[];
  historyCount: number;
  historyViewIndex: number | null;
  isReviewingHistory: boolean;
  onSetHistoryViewIndex: (fn: (cur: number | null) => number | null) => void;
  chatMessages: ChatMessage[];
  playerId: string;
  spectatorMode: boolean;
  canChat: boolean;
  onSendChat: (text: string) => void;
  mode: OpponentMode;
  hasActiveMatch: boolean;
  selectedBotId: BotId;
  onChangeBotId: (botId: BotId) => void;
  kristelLevel: KristelLevel;
  onChangeKristelLevel: (level: KristelLevel) => void;
  sideChoice: SideChoice;
  onChangeSideChoice: (s: SideChoice) => void;
  presetId: string;
  onChangePresetId: (id: string) => void;
  customMin: number;
  onChangeCustomMin: (m: number) => void;
  customInc: number;
  onChangeCustomInc: (i: number) => void;
  noClockPref: boolean;
  onChangeNoClockPref: (v: boolean) => void;
  onStartNewGame: () => void;
  pieceStyle: PieceStyle;
  onChangePieceStyle: (s: PieceStyle) => void;
  showPieceLabels: boolean;
  onTogglePieceLabels: () => void;
  boardZoomed: boolean;
  onToggleZoom: () => void;
  boardSkin: BoardSkinId;
  onOpenBoardSkins: () => void;
}

export const PlayViewDock: React.FC<PlayViewDockProps> = ({
  activeTab,
  moves,
  historyCount,
  historyViewIndex,
  isReviewingHistory,
  onSetHistoryViewIndex,
  chatMessages,
  playerId,
  spectatorMode,
  canChat,
  onSendChat,
  mode,
  hasActiveMatch,
  selectedBotId,
  onChangeBotId,
  kristelLevel,
  onChangeKristelLevel,
  sideChoice,
  onChangeSideChoice,
  presetId,
  onChangePresetId,
  customMin,
  onChangeCustomMin,
  customInc,
  onChangeCustomInc,
  noClockPref,
  onChangeNoClockPref,
  onStartNewGame,
  pieceStyle,
  onChangePieceStyle,
  showPieceLabels,
  onTogglePieceLabels,
  boardZoomed,
  onToggleZoom,
  onOpenBoardSkins,
}) => {
  const moveRows = groupMovesByTurn(moves);

  return (
    <div style={{ maxHeight: '340px', overflowY: 'auto' }}>
      {activeTab === 'moves' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {historyCount > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
              <button
                onClick={() => onSetHistoryViewIndex(() => 0)}
                disabled={historyViewIndex === 0}
                className="eos-pill-btn"
                style={{ minHeight: '36px', padding: '6px', opacity: historyViewIndex === 0 ? 0.4 : 1 }}
              >
                <ChevronsLeft size={16} />
              </button>
              <button
                onClick={() =>
                  onSetHistoryViewIndex((idx) =>
                    idx === null ? historyCount - 1 : Math.max(0, idx - 1)
                  )
                }
                disabled={historyViewIndex === 0}
                className="eos-pill-btn"
                style={{ minHeight: '36px', padding: '6px', opacity: historyViewIndex === 0 ? 0.4 : 1 }}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                onClick={() =>
                  onSetHistoryViewIndex((idx) =>
                    idx === null || idx >= historyCount - 1 ? null : idx + 1
                  )
                }
                disabled={!isReviewingHistory}
                className="eos-pill-btn"
                style={{ minHeight: '36px', padding: '6px', opacity: !isReviewingHistory ? 0.4 : 1 }}
              >
                <ChevronRight size={16} />
              </button>
              <button
                onClick={() => onSetHistoryViewIndex(() => null)}
                disabled={!isReviewingHistory}
                className="eos-pill-btn"
                style={{ minHeight: '36px', padding: '6px', opacity: !isReviewingHistory ? 0.4 : 1 }}
              >
                <ChevronsRight size={16} />
              </button>
            </div>
          )}

          {moveRows.length === 0 ? (
            <p style={{ margin: '18px 0', color: 'var(--text-muted)', fontSize: '0.88rem', textAlign: 'center' }}>
              Darker side moves first.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              {moveRows.map((row) => (
                <div
                  key={row.num}
                  className="mono"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '32px 1fr 1fr',
                    gap: '8px',
                    padding: '8px 10px',
                    borderRadius: '9px',
                    background: 'var(--bg-elev)',
                    fontSize: '0.81rem',
                  }}
                >
                  <span style={{ color: 'var(--text-muted)' }}>{row.num}.</span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    {row.red.map((m) => (
                      <span key={m.id} style={{ color: m.kind === 'capture' ? '#fca5a5' : 'var(--text)' }}>
                        {formatShortMove(m)}
                      </span>
                    ))}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    {row.blue.map((m) => (
                      <span key={m.id} style={{ color: m.kind === 'capture' ? '#93c5fd' : 'var(--text)' }}>
                        {formatShortMove(m)}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'chat' && (
        <MatchChatPanel
          messages={chatMessages.map((m) => ({
            id: m.id,
            senderName: m.senderName,
            text: m.text,
            isMine: m.senderId === playerId,
            tag: m.side === 'spectator' ? 'Spectator' : undefined,
          }))}
          disabled={!canChat || spectatorMode}
          placeholder={
            spectatorMode
              ? 'Spectator read-only mode'
              : canChat
                ? 'Chat with opponent…'
                : 'Chat available in live 1v1 matches'
          }
          onSendMessage={onSendChat}
        />
      )}

      {activeTab === 'match' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
            <button
              onClick={onOpenBoardSkins}
              className="eos-pill-btn"
              style={{ padding: '8px 10px', fontSize: '0.76rem', color: 'var(--emerald-bright)' }}
            >
              Board &amp; Sound
            </button>
            <button
              onClick={() => onChangePieceStyle(pieceStyle === 'figurine' ? 'disc' : 'figurine')}
              className="eos-pill-btn"
              style={{ padding: '8px 10px', fontSize: '0.76rem' }}
            >
              Style: {pieceStyle === 'figurine' ? 'Sculpted' : 'Disc'}
            </button>
            <button
              onClick={onTogglePieceLabels}
              className="eos-pill-btn"
              style={{
                padding: '7px 10px',
                fontSize: '0.75rem',
                color: showPieceLabels ? 'var(--emerald-bright)' : undefined,
                borderColor: showPieceLabels ? 'var(--emerald-bright)' : undefined,
              }}
            >
              Rank Codes: {showPieceLabels ? 'On' : 'Off'}
            </button>
            <button
              onClick={onToggleZoom}
              className="eos-pill-btn"
              style={{
                padding: '7px 10px',
                fontSize: '0.75rem',
                color: boardZoomed ? 'var(--emerald-bright)' : undefined,
                borderColor: boardZoomed ? 'var(--emerald-bright)' : undefined,
              }}
            >
              Board Zoom: {boardZoomed ? '1.4×' : 'Fit'}
            </button>
          </div>

          {mode === 'bot' && !hasActiveMatch && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
                {BOT_ROSTER.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => onChangeBotId(b.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 8px',
                      borderRadius: '8px',
                      border: selectedBotId === b.id ? '1px solid var(--gold)' : '1px solid var(--border)',
                      background: selectedBotId === b.id ? 'var(--gold-soft)' : 'var(--bg-elev)',
                      color: 'var(--text)',
                      fontSize: '0.76rem',
                    }}
                  >
                    <BotAvatar botId={b.id} size={22} />
                    <span>{b.name}</span>
                  </button>
                ))}
              </div>

              {selectedBotId === 'kristel' && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                  {KRISTEL_TIERS.map((t) => (
                    <button
                      key={t.level}
                      onClick={() => onChangeKristelLevel(t.level)}
                      style={{
                        padding: '5px 8px',
                        borderRadius: '7px',
                        border: kristelLevel === t.level ? '1px solid var(--gold)' : '1px solid var(--border)',
                        background: kristelLevel === t.level ? 'var(--gold-soft)' : 'var(--bg-elev)',
                        color: 'var(--text)',
                        fontSize: '0.73rem',
                      }}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '5px' }}>
                {(['red', 'blue', 'random'] as SideChoice[]).map((s) => (
                  <button
                    key={s}
                    onClick={() => onChangeSideChoice(s)}
                    style={{
                      padding: '6px',
                      borderRadius: '8px',
                      border: sideChoice === s ? '1px solid var(--gold)' : '1px solid var(--border)',
                      background: sideChoice === s ? 'var(--gold-soft)' : 'var(--bg-elev)',
                      color: 'var(--text)',
                      fontSize: '0.76rem',
                    }}
                  >
                    {s === 'red' ? '1st (Dark)' : s === 'blue' ? '2nd (Light)' : 'Random'}
                  </button>
                ))}
              </div>
            </>
          )}

          {!hasActiveMatch && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
                {TIME_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => onChangePresetId(p.id)}
                    style={{
                      padding: '7px 8px',
                      borderRadius: '8px',
                      border: presetId === p.id ? '1px solid var(--gold)' : '1px solid var(--border)',
                      background: presetId === p.id ? 'var(--gold-soft)' : 'var(--bg-elev)',
                      color: 'var(--text)',
                      fontSize: '0.76rem',
                      textAlign: 'left',
                    }}
                  >
                    <strong>{p.label}</strong>{' '}
                    <span className="mono" style={{ color: 'var(--text-muted)' }}>
                      {p.id === 'custom' ? `${customMin}|${customInc}` : p.sublabel}
                    </span>
                  </button>
                ))}
              </div>

              {presetId === 'custom' && (
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={customMin}
                    onChange={(e) => onChangeCustomMin(Number(e.target.value) || 1)}
                    style={{ width: '100%', padding: '6px', borderRadius: '7px', border: '1px solid var(--border)', background: 'var(--bg-elev)', color: 'var(--text)' }}
                  />
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={customInc}
                    onChange={(e) => onChangeCustomInc(Number(e.target.value) || 0)}
                    style={{ width: '100%', padding: '6px', borderRadius: '7px', border: '1px solid var(--border)', background: 'var(--bg-elev)', color: 'var(--text)' }}
                  />
                </div>
              )}

              <label style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.8rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={noClockPref}
                  onChange={(e) => onChangeNoClockPref(e.target.checked)}
                />
                Untimed game
              </label>

              <button
                onClick={onStartNewGame}
                className="eos-cta-primary"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '10px',
                  borderRadius: '10px',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                }}
              >
                <Sliders size={14} /> <Play size={13} fill="currentColor" /> Start New Match
              </button>
            </>
          )}
        </div>
      )}

      {activeTab === 'rules' && <RulesPanel pieceStyle={pieceStyle} />}
    </div>
  );
};
