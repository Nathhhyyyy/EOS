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
  const rounds = Array.from({ length: event.totalRounds }, (_, i) => i + 1);

  return (
    <div style={{ overflowX: 'auto', paddingBottom: '6px' }}>
      <div style={{ display: 'flex', gap: '14px', minWidth: `${Math.max(1, rounds.length) * 205}px` }}>
        {rounds.map((r) => {
          const matches = event.pairings.filter((p) => p.round === r);
          const roundLabel =
            r === event.totalRounds
              ? 'Finals'
              : r === event.totalRounds - 1
                ? 'Semifinals'
                : `Round ${r}`;
          return (
            <div
              key={r}
              style={{
                flex: 1,
                minWidth: '190px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div
                className="mono"
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 800,
                  color: r === event.currentRound ? 'var(--emerald-bright)' : 'var(--text-muted)',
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
                    borderRadius: '10px',
                    border: '1px dashed var(--border)',
                    fontSize: '0.74rem',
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
                        borderRadius: '11px',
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
                            padding: '7px 10px',
                            borderTop: idx === 1 ? '1px solid var(--border)' : 'none',
                            background: slot.isWinner ? 'var(--emerald-soft)' : 'transparent',
                            cursor: slot.p?.isHuman ? 'pointer' : 'default',
                            fontSize: '0.78rem',
                          }}
                        >
                          <span style={{ fontWeight: slot.isWinner ? 800 : 600, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            {slot.isWinner && <Crown size={12} color="var(--gold)" />}
                            {slot.p?.name ?? slot.sideLabel}
                          </span>
                          <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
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
