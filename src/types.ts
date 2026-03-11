export interface Tournament {
  id: string;
  name: string;
  division: 'Boys' | 'Girls';
  status: 'upcoming' | 'active' | 'completed';
}

export interface Team {
  id: string;
  name: string;
  tournamentId: string;
  group: 'A' | 'B' | 'None';
  goalsScored: number;
}

export interface Player {
  id: string;
  name: string;
  teamId: string;
  number: number;
  isGK: boolean;
}

export interface Match {
  id: string;
  tournamentId: string;
  team1Id: string;
  team2Id: string;
  score1: number;
  score2: number;
  status: 'scheduled' | 'live' | 'finished';
  clock: number; // in seconds
  half: number;
  isPaused: boolean;
  type: 'group' | 'semi' | 'final' | 'shootout';
}

export interface MatchEvent {
  id: string;
  matchId: string;
  type: 'goal' | 'assist' | 'card_green' | 'card_yellow' | 'card_red' | 'sub_in' | 'sub_out';
  playerId: string;
  teamId: string;
  matchTime: number; // match clock at event
  metadata?: any;
}

export interface UserProfile {
  id: string;
  email: string;
  role: 'admin' | 'viewer';
}
