import { Player, GameSettings, GamePhase, NightActions, NightResult, EliminationResult, VoteRecord, Role } from './types';

export function shuffle<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function assignRoles(players: Player[], settings: GameSettings): Player[] {
  // Don't change moderators
  const nonModerators = players.filter(p => p.role !== 'moderator');
  const moderators = players.filter(p => p.role === 'moderator');

  const roles: Role[] = [];

  // Add mafia roles
  for (let i = 0; i < settings.mafiaCount; i++) {
    roles.push('mafia');
  }

  // Add special roles
  if (settings.enableDoctor) {
    roles.push('doctor');
  }
  if (settings.enableDetective) {
    roles.push('detective');
  }

  // Fill rest with villagers
  while (roles.length < nonModerators.length) {
    roles.push('villager');
  }

  // Shuffle roles
  const shuffledRoles = shuffle(roles);

  // Assign roles to non-moderator players
  const updatedNonModerators = nonModerators.map((player, index) => ({
    ...player,
    role: shuffledRoles[index] as Role,
    hasActed: false,
    isAlive: true,
  }));

  // Keep moderators as-is but reset hasActed
  const updatedModerators = moderators.map(p => ({ ...p, hasActed: false, isAlive: true }));

  return [...updatedNonModerators, ...updatedModerators];
}

export function getAlivePlayers(players: Player[]): Player[] {
  return players.filter(p => p.isAlive && p.role !== 'moderator');
}

export function getAliveMafia(players: Player[]): Player[] {
  return players.filter(p => p.isAlive && p.role === 'mafia');
}

export function getAliveTown(players: Player[]): Player[] {
  return players.filter(p => p.isAlive && p.role !== 'mafia' && p.role !== 'moderator');
}

export function checkWinCondition(players: Player[]): 'mafia' | 'town' | null {
  const aliveMafia = getAliveMafia(players);
  const aliveTown = getAliveTown(players);

  if (aliveMafia.length === 0) {
    return 'town';
  }

  if (aliveMafia.length >= aliveTown.length) {
    return 'mafia';
  }

  return null;
}

export function processNightActions(
  players: Player[],
  nightActions: NightActions
): { updatedPlayers: Player[]; nightResult: NightResult } {
  // Determine mafia target by majority vote (random tiebreak)
  const mafiaVotes = nightActions.mafiaVotes;
  const voteCounts: Record<string, number> = {};

  Object.values(mafiaVotes).forEach(targetId => {
    voteCounts[targetId] = (voteCounts[targetId] || 0) + 1;
  });

  let mafiaTarget: string | null = null;

  if (Object.keys(voteCounts).length > 0) {
    const maxVotes = Math.max(...Object.values(voteCounts));
    const topTargets = Object.keys(voteCounts).filter(id => voteCounts[id] === maxVotes);
    mafiaTarget = topTargets[Math.floor(Math.random() * topTargets.length)];
  }

  const doctorTarget = nightActions.doctorTarget;

  let eliminatedPlayerId: string | null = null;
  let eliminatedPlayerName: string | null = null;
  let eliminatedRole: Role | null = null;
  let saved = false;

  if (mafiaTarget !== null) {
    if (mafiaTarget === doctorTarget) {
      // Doctor saved the target
      saved = true;
    } else {
      // Eliminate the mafia target
      eliminatedPlayerId = mafiaTarget;
      const targetPlayer = players.find(p => p.id === mafiaTarget);
      if (targetPlayer) {
        eliminatedPlayerName = targetPlayer.name;
        eliminatedRole = targetPlayer.role;
      }
    }
  }

  const updatedPlayers = players.map(p => {
    if (p.id === eliminatedPlayerId) {
      return { ...p, isAlive: false };
    }
    return p;
  });

  const nightResult: NightResult = {
    eliminatedPlayerId,
    eliminatedPlayerName,
    eliminatedRole,
    saved,
  };

  return { updatedPlayers, nightResult };
}

export function processVotes(
  players: Player[],
  votes: VoteRecord,
  settings: GameSettings
): { updatedPlayers: Player[]; eliminationResult: EliminationResult } {
  const voteCounts: Record<string, number> = {};
  let skipCount = 0;

  Object.values(votes).forEach(targetId => {
    if (targetId === 'skip') {
      skipCount++;
    } else {
      voteCounts[targetId] = (voteCounts[targetId] || 0) + 1;
    }
  });

  const totalVotes = Object.values(votes).length;
  const alivePlayers = getAlivePlayers(players);
  const eligibleVoters = alivePlayers.length;

  // Check if skip majority
  const skipMajority = settings.allowSkipVote && skipCount > eligibleVoters / 2;

  let eliminatedPlayerId: string | null = null;
  let eliminatedPlayerName: string | null = null;
  let eliminatedRole: Role | null = null;
  let isSkip = false;

  if (skipMajority || Object.keys(voteCounts).length === 0) {
    isSkip = true;
  } else {
    // Find player with most votes (random tiebreak)
    const maxVotes = Math.max(...Object.values(voteCounts));
    const topTargets = Object.keys(voteCounts).filter(id => voteCounts[id] === maxVotes);
    eliminatedPlayerId = topTargets[Math.floor(Math.random() * topTargets.length)];
    const targetPlayer = players.find(p => p.id === eliminatedPlayerId);
    if (targetPlayer) {
      eliminatedPlayerName = targetPlayer.name;
      eliminatedRole = targetPlayer.role;
    }
  }

  const updatedPlayers = players.map(p => {
    if (p.id === eliminatedPlayerId) {
      return { ...p, isAlive: false };
    }
    return p;
  });

  const eliminationResult: EliminationResult = {
    eliminatedPlayerId,
    eliminatedPlayerName,
    eliminatedRole,
    isSkip,
    voteCounts,
  };

  return { updatedPlayers, eliminationResult };
}

export function allNightActionsComplete(
  players: Player[],
  nightActions: NightActions,
  phase: GamePhase
): boolean {
  if (phase === 'MAFIA_ACTION') {
    const aliveMafia = getAliveMafia(players);
    if (aliveMafia.length === 0) return true;
    return aliveMafia.every(m => nightActions.mafiaVotes[m.id] !== undefined);
  }

  if (phase === 'DOCTOR_ACTION') {
    const doctor = players.find(p => p.isAlive && p.role === 'doctor');
    if (!doctor) return true;
    return nightActions.doctorTarget !== null;
  }

  if (phase === 'DETECTIVE_ACTION') {
    const detective = players.find(p => p.isAlive && p.role === 'detective');
    if (!detective) return true;
    return nightActions.detectiveTarget !== null;
  }

  return false;
}

export function getNextPhase(
  currentPhase: GamePhase,
  settings: GameSettings,
  players: Player[]
): GamePhase {
  const hasLivingDoctor = settings.enableDoctor && players.some(p => p.isAlive && p.role === 'doctor');
  const hasLivingDetective = settings.enableDetective && players.some(p => p.isAlive && p.role === 'detective');

  switch (currentPhase) {
    case 'LOBBY':
      return 'ROLE_REVEAL';
    case 'ROLE_REVEAL':
      return 'NIGHT_START';
    case 'NIGHT_START':
      return 'MAFIA_ACTION';
    case 'MAFIA_ACTION':
      if (hasLivingDoctor) return 'DOCTOR_ACTION';
      if (hasLivingDetective) return 'DETECTIVE_ACTION';
      return 'NIGHT_RESULT';
    case 'DOCTOR_ACTION':
      if (hasLivingDetective) return 'DETECTIVE_ACTION';
      return 'NIGHT_RESULT';
    case 'DETECTIVE_ACTION':
      return 'NIGHT_RESULT';
    case 'NIGHT_RESULT':
      return 'DAY_DISCUSSION';
    case 'DAY_DISCUSSION':
      return 'VOTING';
    case 'VOTING':
      return 'ELIMINATION_RESULT';
    case 'ELIMINATION_RESULT':
      return 'NIGHT_START';
    case 'GAME_OVER':
      return 'LOBBY';
    default:
      return 'LOBBY';
  }
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // removed 0,O,I,1
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function getPhaseDuration(phase: GamePhase, settings: GameSettings): number | null {
  switch (phase) {
    case 'NIGHT_START':
      return 3000;
    case 'MAFIA_ACTION':
      return 90000;
    case 'DOCTOR_ACTION':
      return 60000;
    case 'DETECTIVE_ACTION':
      return 60000;
    case 'NIGHT_RESULT':
      return 6000;
    case 'DAY_DISCUSSION':
      return settings.discussionTime * 1000;
    case 'VOTING':
      return settings.votingTime * 1000;
    case 'ELIMINATION_RESULT':
      return 6000;
    default:
      return null;
  }
}
