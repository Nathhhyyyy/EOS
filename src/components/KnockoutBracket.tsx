import React from 'react';
import { Crown } from 'lucide-react';
import { TournamentEvent, TournamentParticipant } from '../engine/tournaments';

interface KnockoutBracketProps {
  event: TournamentEvent;
  participantMap: Map<string, TournamentParticipant>;
  onInspectPlayer?: (name: string) => void;
}

export const KnockoutBracket: React.FC<KnockoutBracketProps> = ({
  event,
  participantMap,
  onInspectPlayer,
}) => {
  const bracketRoundsCount = Math.max(
    1,
    Math.ceil(Math.log2(Math.max(2, event.participants.length)))
  );
  const displayTotalRounds =
    event.status === 'completed'
      ? Math.max(1, Math.min(bracketRoundsCount, ...event.pairings.map((p) => p.round), 1))
      : bracketRoundsCount;

  const rounds = Array.from({ length: displayTotalRounds }, (_, i) => i + 1);

  const getRoundLabel = (r: number, total: number) => {
    if (r === total) return total === 1 ? 'Finals Match' : 'Finals';
    if (r === total - 1) return 'Semifinals';
    if (r === total - 2) return 'Quarterfinals';
    return `Round ${r}`;
  };

  return (
    <div style={{ overflowX: 'auto', paddingBottom: '4px' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            rounds.length === 1
              ? '1fr'
              : `repeat(${rounds.length}, minmax(185px, 1fr))`,
          gap: '10px',
        }}
      >
        {rounds.map((r) => {
          const matches = event.pairings.filter((p) => p.round === r);
          const roundLabel = getRoundLabel(r, displayTotalRounds);
          return (
            <div
              key={r}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div
                className="mono"
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  color:
                    r === event.currentRound && event.status !== 'completed'
                      ? 'var(--emerald-bright)'
                      : 'var(--text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                }}
              >
                {roundLabel}
              </div>

              {matches.length === 0 ? (
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '11px',
                    border: '1px dashed var(--border)',
                    fontSize: '0.8rem',
                    color: 'var(--text-muted)',
                  }}
                >
                  Awaiting winners…
                </div>
              ) : (
                matches.map((m) => {
                  const red = participantMap.get(m.redId);
                  const blue = participantMap.get(m.blueId);
                  return (
                    <div
                      key={m.id}
                      style={{
                        borderRadius: '12px',
                        border: '1px solid var(--border-strong)',
                        background: 'var(--bg-elev)',
                        overflow: 'hidden',
                      }}
                    >
                      {[
                        { p: red, isWinner: m.result === 'red', sideLabel: '1st' },
                        { p: blue, isWinner: m.result === 'blue', sideLabel: '2nd' },
                      ].map((slot, idx) => (
                        <div
                          key={idx}
                          onClick={() => slot.p?.isHuman && onInspectPlayer?.(slot.p.name)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '9px 12px',
                            borderTop: idx === 1 ? '1px solid var(--border)' : 'none',
                            background: slot.isWinner ? 'var(--emerald-soft)' : 'transparent',
                            cursor: slot.p?.isHuman ? 'pointer' : 'default',
                            fontSize: '0.85rem',
                          }}
                        >
                          <span
                            style={{
                              fontWeight: slot.isWinner ? 800 : 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                            }}
                          >
                            {slot.isWinner && <Crown size={13} color="var(--gold)" />}
                            {slot.p?.name ?? slot.sideLabel}
                          </span>
                          <span
                            className="mono"
                            style={{
                              fontSize: '0.73rem',
                              fontWeight: 700,
                              color: slot.isWinner ? 'var(--emerald-bright)' : 'var(--text-muted)',
                            }}
                          >
                            {m.result === 'pending'
                              ? 'Live'
                              : m.result === 'draw'
                                ? '½'
                                : slot.isWinner
                                  ? 'WIN'
                                  : 'OUT'}
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                })
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
