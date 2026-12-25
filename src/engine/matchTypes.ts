import { BotId } from '../engine/bots';
import { Side } from '../engine/eos';

export type OpponentMode = 'bot' | 'local' | 'online';
export type SideChoice = 'red' | 'blue' | 'random';

export interface ActiveTournamentMatch {
  tournamentId: string;
  tournamentTitle: string;
  round: number;
  pairingId: string;
  matchId: string;
  opponentId?: string;
  opponentName: string;
  opponentRating: number;
  opponentBotId?: BotId;
  humanSide: Side;
  minutes: number;
  increment: number;
  isDirectOnlineRoom?: boolean;
  redPlayerId?: string;
  bluePlayerId?: string;
  spectatorMode?: boolean;
  spectatorRedName?: string;
  spectatorBlueName?: string;
}

export interface TimeControlPreset {
  id: string;
  label: string;
  sublabel: string;
  minutes: number;
  increment: number;
}

export const TIME_PRESETS: TimeControlPreset[] = [
  { id: 'bullet', label: 'Bullet', sublabel: '1 min', minutes: 1, increment: 0 },
  { id: 'blitz', label: 'Blitz', sublabel: '3 | 2', minutes: 3, increment: 2 },
  { id: 'rapid', label: 'Rapid', sublabel: '10 min', minutes: 10, increment: 0 },
  { id: 'standard', label: 'Standard', sublabel: '15 | 10', minutes: 15, increment: 10 },
  { id: 'classical', label: 'Classical', sublabel: '30 min', minutes: 30, increment: 0 },
  { id: 'custom', label: 'Custom', sublabel: '5 | 3', minutes: 5, increment: 3 },
];
