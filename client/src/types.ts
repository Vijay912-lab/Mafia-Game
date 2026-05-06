export type Role = 'mafia' | 'villager' | 'doctor' | 'detective' | 'moderator';

export type GamePhase =
  | 'LOBBY'
  | 'ROLE_REVEAL'
  | 'NIGHT_START'
  | 'MAFIA_ACTION'
  | 'DOCTOR_ACTION'
  | 'DETECTIVE_ACTION'
  | 'NIGHT_RESULT'
  | 'DAY_DISCUSSION'
  | 'VOTING'
  | 'ELIMINATION_RESULT'
  | 'GAME_OVER';

export interface Player {
  id: string;
  name: string;
  role: Role | null;
  isAlive: boolean;
  isHost: boolean;
  socketId: string;
  hasActed: boolean;
  connected: boolean;
}

export interface GameSettings {
  mafiaCount: number;
  enableDoctor: boolean;
  enableDetective: boolean;
  enableModerator: boolean;
  discussionTime: number;
  votingTime: number;
  revealRole: boolean;
  allowSkipVote: boolean;
  autoAdvance: boolean;
}

export interface NightResult {
  eliminatedPlayerId: string | null;
  eliminatedPlayerName: string | null;
  eliminatedRole: Role | null;
  saved: boolean;
}

export interface EliminationResult {
  eliminatedPlayerId: string | null;
  eliminatedPlayerName: string | null;
  eliminatedRole: Role | null;
  isSkip: boolean;
  voteCounts: Record<string, number>;
}

export interface VoteRecord {
  [voterId: string]: string;
}

export interface PublicPlayer {
  id: string;
  name: string;
  isAlive: boolean;
  isHost: boolean;
  connected: boolean;
  role?: Role;
}

export interface PublicGameState {
  roomCode: string;
  phase: GamePhase;
  players: PublicPlayer[];
  settings: GameSettings;
  nightResult: NightResult | null;
  eliminationResult: EliminationResult | null;
  winner: 'mafia' | 'town' | null;
  votes: VoteRecord;
  phaseEndTime: number | null;
  round: number;
}

export interface PrivatePlayerData {
  playerId: string;
  role: Role | null;
  mafiaMembers: Array<{ id: string; name: string }>;
}

export interface LocalPlayerState {
  playerId: string;
  roomCode: string;
  role: Role | null;
  mafiaMembers: Array<{ id: string; name: string }>;
  detectiveResults: Array<{ targetName: string; isMafia: boolean; round: number }>;
}
