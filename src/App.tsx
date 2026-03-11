import React, { useState, useEffect, useRef } from 'react';
import { 
  auth, db, googleProvider, signInWithPopup, signOut, onAuthStateChanged, 
  doc, getDoc, setDoc, collection, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, getDocs,
  OperationType, handleFirestoreError
} from './firebase';
import { Tournament, Team, Player, Match, MatchEvent, UserProfile } from './types';
import { cn, formatTime } from './utils';
import { 
  Trophy, Users, Clock, Play, Pause, RotateCcw, Plus, Trash2, Edit2, 
  ChevronRight, LogOut, Shield, ShieldAlert, Activity, History, List
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Components ---

const ErrorBoundary = ({ children }: { children: React.ReactNode }) => {
  const [hasError, setHasError] = useState(false);
  const [errorInfo, setErrorInfo] = useState<any>(null);

  useEffect(() => {
    const handleError = (e: ErrorEvent) => {
      if (e.error?.message?.startsWith('{')) {
        try {
          const info = JSON.parse(e.error.message);
          setErrorInfo(info);
          setHasError(true);
        } catch (err) {}
      }
    };
    window.addEventListener('error', handleError);
    return () => window.removeEventListener('error', handleError);
  }, []);

  if (hasError) {
    return (
      <div className="min-h-screen bg-zinc-900 text-zinc-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-zinc-800 border border-red-500/50 rounded-xl p-8 shadow-2xl">
          <ShieldAlert className="w-12 h-12 text-red-500 mb-4" />
          <h2 className="text-2xl font-bold mb-2">Permission Denied</h2>
          <p className="text-zinc-400 mb-6">
            {errorInfo?.error || "You don't have permission to perform this action."}
          </p>
          <button 
            onClick={() => window.location.reload()}
            className="w-full py-3 bg-red-600 hover:bg-red-700 rounded-lg font-medium transition-colors"
          >
            Reload Application
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [view, setView] = useState<'dashboard' | 'match' | 'setup' | 'leaderboard'>('dashboard');
  const [selectedTournament, setSelectedTournament] = useState<Tournament | null>(null);
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);

  // Global Data
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);

  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const userDoc = await getDoc(doc(db, 'users', u.uid));
        if (userDoc.exists()) {
          setProfile(userDoc.data() as UserProfile);
        } else {
          const newProfile: UserProfile = {
            id: u.uid,
            email: u.email || '',
            role: u.email === 'saratchandranallabati@gmail.com' ? 'admin' : 'viewer'
          };
          await setDoc(doc(db, 'users', u.uid), newProfile);
          setProfile(newProfile);
        }
      } else {
        setProfile(null);
      }
      setIsAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!isAuthReady || !user) return;
    const unsubT = onSnapshot(collection(db, 'tournaments'), (s) => {
      setTournaments(s.docs.map(d => ({ id: d.id, ...d.data() } as Tournament)));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'tournaments'));

    const unsubTe = onSnapshot(collection(db, 'teams'), (s) => {
      setTeams(s.docs.map(d => ({ id: d.id, ...d.data() } as Team)));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'teams'));

    const unsubP = onSnapshot(collection(db, 'players'), (s) => {
      setPlayers(s.docs.map(d => ({ id: d.id, ...d.data() } as Player)));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'players'));

    return () => { unsubT(); unsubTe(); unsubP(); };
  }, [isAuthReady, user]);

  const login = async () => {
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error: any) {
      console.error('Login Error:', error);
      if (error.code === 'auth/popup-blocked') {
        setAuthError('The login popup was blocked by your browser. Please allow popups for this site.');
      } else if (error.code === 'auth/cancelled-popup-request') {
        // Silently ignore or log - another popup was already requested
      } else {
        setAuthError(error.message || 'An unexpected error occurred during login.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const logout = () => signOut(auth);

  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-[#E4E3E0] flex items-center justify-center">
        <div className="animate-pulse text-zinc-900 font-mono">INITIALIZING_SYSTEM...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#E4E3E0] flex items-center justify-center p-6">
        <div className="max-w-md w-full text-center">
          <Trophy className="w-16 h-16 mx-auto mb-6 text-zinc-900" />
          <h1 className="text-4xl font-bold text-zinc-900 mb-4 font-serif italic">Hockey Tournament Pro</h1>
          <p className="text-zinc-600 mb-8">Manage brackets, live matches, and player stats with real-time sync.</p>
          
          {authError && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 text-sm font-mono">
              ERROR: {authError}
            </div>
          )}

          <button 
            onClick={login}
            disabled={isLoggingIn}
            className={cn(
              "px-8 py-4 bg-zinc-900 text-[#E4E3E0] rounded-none font-mono transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,0.2)] active:shadow-none active:translate-x-1 active:translate-y-1",
              isLoggingIn ? "opacity-50 cursor-not-allowed" : "hover:bg-zinc-800"
            )}
          >
            {isLoggingIn ? 'SIGNING_IN...' : 'SIGN_IN_WITH_GOOGLE'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#E4E3E0] text-zinc-900 font-sans selection:bg-zinc-900 selection:text-[#E4E3E0]">
        {/* Header */}
        <header className="border-b border-zinc-900 p-4 flex items-center justify-between sticky top-0 bg-[#E4E3E0]/80 backdrop-blur-sm z-50">
          <div className="flex items-center gap-4">
            <div className="bg-zinc-900 text-[#E4E3E0] p-2">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold uppercase tracking-tighter text-xl">HT_PRO_v1.0</h1>
              <div className="text-[10px] font-mono opacity-50 flex gap-2">
                <span>USER: {profile?.email}</span>
                <span>ROLE: {profile?.role?.toUpperCase()}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setView('dashboard')}
              className={cn("px-3 py-1 text-xs font-mono border border-zinc-900", view === 'dashboard' && "bg-zinc-900 text-[#E4E3E0]")}
            >
              DASHBOARD
            </button>
            <button 
              onClick={() => setView('leaderboard')}
              className={cn("px-3 py-1 text-xs font-mono border border-zinc-900", view === 'leaderboard' && "bg-zinc-900 text-[#E4E3E0]")}
            >
              LEADERBOARD
            </button>
            {profile?.role === 'admin' && (
              <button 
                onClick={() => setView('setup')}
                className={cn("px-3 py-1 text-xs font-mono border border-zinc-900", view === 'setup' && "bg-zinc-900 text-[#E4E3E0]")}
              >
                SETUP
              </button>
            )}
            <button 
              onClick={logout}
              className="p-2 hover:bg-zinc-200 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="p-6 max-w-7xl mx-auto">
          <AnimatePresence mode="wait">
            {view === 'dashboard' && (
              <Dashboard 
                tournaments={tournaments} 
                onSelectTournament={(t) => { setSelectedTournament(t); setView('match'); }}
              />
            )}
            {view === 'match' && selectedTournament && (
              <MatchView 
                tournament={selectedTournament} 
                teams={teams.filter(t => t.tournamentId === selectedTournament.id)}
                isAdmin={profile?.role === 'admin'}
              />
            )}
            {view === 'leaderboard' && (
              <Leaderboard 
                teams={teams}
                players={players}
              />
            )}
            {view === 'setup' && profile?.role === 'admin' && (
              <SetupView 
                tournaments={tournaments}
                teams={teams}
                players={players}
              />
            )}
          </AnimatePresence>
        </main>
      </div>
    </ErrorBoundary>
  );
}

// --- Sub-Views ---

function Dashboard({ tournaments, onSelectTournament }: { tournaments: Tournament[], onSelectTournament: (t: Tournament) => void }) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="grid grid-cols-1 md:grid-cols-2 gap-6"
    >
      <div className="col-span-full mb-4">
        <h2 className="text-3xl font-serif italic border-b border-zinc-900 pb-2">Active Tournaments</h2>
      </div>
      {tournaments.map(t => (
        <div 
          key={t.id}
          onClick={() => onSelectTournament(t)}
          className="group border border-zinc-900 p-6 cursor-pointer hover:bg-zinc-900 hover:text-[#E4E3E0] transition-all"
        >
          <div className="flex justify-between items-start mb-4">
            <span className="text-[10px] font-mono opacity-50 uppercase tracking-widest">DIV: {t.division}</span>
            <span className={cn("text-[10px] font-mono px-2 py-0.5 border border-zinc-900 group-hover:border-[#E4E3E0]", 
              t.status === 'active' ? "bg-emerald-500/20 text-emerald-700 group-hover:text-emerald-400" : "opacity-50"
            )}>
              {t.status.toUpperCase()}
            </span>
          </div>
          <h3 className="text-2xl font-bold mb-2 uppercase tracking-tight">{t.name}</h3>
          <div className="flex items-center gap-2 text-xs opacity-70">
            <Users className="w-3 h-3" />
            <span>Format: {t.division === 'Boys' ? 'Cross-Group' : 'Round-Robin'}</span>
          </div>
          <div className="mt-6 flex justify-end">
            <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </div>
        </div>
      ))}
      {tournaments.length === 0 && (
        <div className="col-span-full p-12 border border-dashed border-zinc-900 text-center opacity-50">
          NO_TOURNAMENTS_FOUND. PLEASE_SETUP_IN_ADMIN_PANEL.
        </div>
      )}
    </motion.div>
  );
}

function MatchView({ tournament, teams, isAdmin }: { tournament: Tournament, teams: Team[], isAdmin: boolean }) {
  const [matches, setMatches] = useState<Match[]>([]);
  const [activeMatch, setActiveMatch] = useState<Match | null>(null);
  const [showNewMatchForm, setShowNewMatchForm] = useState(false);
  const [mTeam1, setMTeam1] = useState('');
  const [mTeam2, setMTeam2] = useState('');
  const [deletingMatchId, setDeletingMatchId] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'matches'), where('tournamentId', '==', tournament.id));
    const unsubM = onSnapshot(q, (s) => {
      setMatches(s.docs.map(d => ({ id: d.id, ...d.data() } as Match)));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'matches'));
    return unsubM;
  }, [tournament.id]);

  const createMatch = async () => {
    if (!mTeam1 || !mTeam2 || mTeam1 === mTeam2) return;
    try {
      await addDoc(collection(db, 'matches'), {
        tournamentId: tournament.id,
        team1Id: mTeam1,
        team2Id: mTeam2,
        score1: 0,
        score2: 0,
        status: 'scheduled',
        clock: 420,
        half: 1,
        isPaused: true,
        type: 'group'
      });
      setShowNewMatchForm(false);
      setMTeam1('');
      setMTeam2('');
    } catch (e) { handleFirestoreError(e, OperationType.CREATE, 'matches'); }
  };

  const deleteMatch = async (mId: string) => {
    if (deletingMatchId !== mId) {
      setDeletingMatchId(mId);
      setTimeout(() => setDeletingMatchId(null), 3000);
      return;
    }
    try {
      await deleteDoc(doc(db, 'matches', mId));
      // Also delete events for this match
      const eventsSnap = await getDocs(query(collection(db, 'events'), where('matchId', '==', mId)));
      for (const eDoc of eventsSnap.docs) {
        await deleteDoc(doc(db, 'events', eDoc.id));
      }
      setDeletingMatchId(null);
    } catch (e) { handleFirestoreError(e, OperationType.DELETE, 'matches'); }
  };

  if (activeMatch) {
    return <LiveDesk match={activeMatch} isAdmin={isAdmin} onBack={() => setActiveMatch(null)} />;
  }

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-8"
    >
      <div className="flex justify-between items-end border-b border-zinc-900 pb-4">
        <div>
          <h2 className="text-4xl font-bold uppercase tracking-tighter">{tournament.name}</h2>
          <p className="text-xs font-mono opacity-50">DIVISION: {tournament.division} | TEAMS: {teams.length}</p>
        </div>
        {isAdmin && (
          <button 
            onClick={() => setShowNewMatchForm(!showNewMatchForm)}
            className="px-4 py-2 bg-zinc-900 text-[#E4E3E0] text-xs font-mono hover:bg-zinc-800"
          >
            {showNewMatchForm ? 'CANCEL' : '+ NEW_MATCH'}
          </button>
        )}
      </div>

      {showNewMatchForm && (
        <div className="bg-white p-6 border border-zinc-900 space-y-4">
          <h3 className="font-bold uppercase text-sm">Create New Match</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase opacity-50">Team 1</label>
              <select 
                value={mTeam1}
                onChange={e => setMTeam1(e.target.value)}
                className="w-full p-2 border border-zinc-900 focus:outline-none"
              >
                <option value="">Select Team</option>
                {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase opacity-50">Team 2</label>
              <select 
                value={mTeam2}
                onChange={e => setMTeam2(e.target.value)}
                className="w-full p-2 border border-zinc-900 focus:outline-none"
              >
                <option value="">Select Team</option>
                {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          </div>
          <button 
            onClick={createMatch}
            disabled={!mTeam1 || !mTeam2 || mTeam1 === mTeam2}
            className="w-full py-2 bg-zinc-900 text-[#E4E3E0] font-mono text-xs hover:bg-zinc-800 disabled:opacity-50"
          >
            GENERATE_FIXTURE
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4">
        {matches.map(m => {
          const t1 = teams.find(t => t.id === m.team1Id);
          const t2 = teams.find(t => t.id === m.team2Id);
          return (
            <div 
              key={m.id}
              className="group border border-zinc-900 p-4 flex items-center justify-between hover:bg-zinc-100 transition-colors relative"
            >
              <div onClick={() => setActiveMatch(m)} className="flex-1 text-right pr-8 cursor-pointer">
                <span className="text-xl font-bold uppercase">{t1?.name || 'TEAM_1'}</span>
              </div>
              <div onClick={() => setActiveMatch(m)} className="flex flex-col items-center gap-1 px-8 border-x border-zinc-900 min-w-[120px] cursor-pointer">
                <span className="text-3xl font-mono font-bold">{m.score1} - {m.score2}</span>
                <span className={cn("text-[10px] font-mono px-2 py-0.5 border border-zinc-900", 
                  m.status === 'live' ? "bg-red-500 text-white animate-pulse" : "opacity-50"
                )}>
                  {m.status.toUpperCase()}
                </span>
              </div>
              <div onClick={() => setActiveMatch(m)} className="flex-1 text-left pl-8 cursor-pointer">
                <span className="text-xl font-bold uppercase">{t2?.name || 'TEAM_2'}</span>
              </div>
              
              {isAdmin && (
                <button 
                  onClick={(e) => { e.stopPropagation(); deleteMatch(m.id); }}
                  className={cn(
                    "absolute -right-2 top-1/2 -translate-y-1/2 p-2 opacity-0 group-hover:opacity-100 transition-opacity",
                    deletingMatchId === m.id ? "text-red-600" : "text-zinc-400 hover:text-red-600"
                  )}
                  title="Delete Match"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}

function LiveDesk({ match, isAdmin, onBack }: { match: Match, isAdmin: boolean, onBack: () => void }) {
  const [events, setEvents] = useState<MatchEvent[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const timerRef = useRef<any>(null);

  useEffect(() => {
    const unsubE = onSnapshot(query(collection(db, 'events'), where('matchId', '==', match.id)), (s) => {
      setEvents(s.docs.map(d => ({ id: d.id, ...d.data() } as MatchEvent)).sort((a, b) => b.matchTime - a.matchTime));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'events'));
    const unsubP = onSnapshot(collection(db, 'players'), (s) => {
      setPlayers(s.docs.map(d => ({ id: d.id, ...d.data() } as Player)));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'players'));
    const unsubT = onSnapshot(collection(db, 'teams'), (s) => {
      setTeams(s.docs.map(d => ({ id: d.id, ...d.data() } as Team)));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'teams'));
    return () => { unsubE(); unsubP(); unsubT(); };
  }, [match.id]);

  useEffect(() => {
    if (!match.isPaused && match.status === 'live' && match.clock > 0) {
      timerRef.current = setInterval(async () => {
        try {
          await updateDoc(doc(db, 'matches', match.id), { clock: match.clock - 1 });
        } catch (e) {}
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [match.isPaused, match.status, match.clock]);

  const t1 = teams.find(t => t.id === match.team1Id);
  const t2 = teams.find(t => t.id === match.team2Id);
  const p1 = players.filter(p => p.teamId === match.team1Id);
  const p2 = players.filter(p => p.teamId === match.team2Id);

  const logEvent = async (type: MatchEvent['type'], playerId: string, teamId: string) => {
    if (!isAdmin) return;
    try {
      await addDoc(collection(db, 'events'), {
        matchId: match.id,
        type,
        playerId,
        teamId,
        matchTime: match.clock,
        timestamp: Date.now()
      });
      if (type === 'goal') {
        const isTeam1 = teamId === match.team1Id;
        await updateDoc(doc(db, 'matches', match.id), {
          [isTeam1 ? 'score1' : 'score2']: (isTeam1 ? match.score1 : match.score2) + 1
        });
      }
    } catch (e) { handleFirestoreError(e, OperationType.CREATE, 'events'); }
  };

  const deleteEvent = async (event: MatchEvent) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'events', event.id));
      if (event.type === 'goal') {
        const isTeam1 = event.teamId === match.team1Id;
        await updateDoc(doc(db, 'matches', match.id), {
          [isTeam1 ? 'score1' : 'score2']: Math.max(0, (isTeam1 ? match.score1 : match.score2) - 1)
        });
      }
    } catch (e) { handleFirestoreError(e, OperationType.DELETE, 'events'); }
  };

  return (
    <div className="space-y-6">
      <button onClick={onBack} className="text-xs font-mono flex items-center gap-1 hover:underline">
        <ChevronRight className="w-4 h-4 rotate-180" /> BACK_TO_MATCHES
      </button>

      {/* Scoreboard */}
      <div className="bg-zinc-900 text-[#E4E3E0] p-8 border border-zinc-900 shadow-[8px_8px_0px_0px_rgba(0,0,0,0.1)]">
        <div className="flex justify-between items-center mb-8">
          <div className="flex-1 text-center">
            <h3 className="text-3xl font-bold uppercase tracking-tighter">{t1?.name}</h3>
            <span className="text-[10px] font-mono opacity-50">TEAM_A</span>
          </div>
          <div className="flex flex-col items-center gap-2 px-12 border-x border-[#E4E3E0]/20">
            <span className="text-6xl font-mono font-bold tracking-tighter">{match.score1} : {match.score2}</span>
            <div className="flex items-center gap-4">
              <span className="text-2xl font-mono bg-[#E4E3E0] text-zinc-900 px-3 py-1">{formatTime(match.clock)}</span>
              <span className="text-xs font-mono opacity-50">HALF {match.half}</span>
            </div>
          </div>
          <div className="flex-1 text-center">
            <h3 className="text-3xl font-bold uppercase tracking-tighter">{t2?.name}</h3>
            <span className="text-[10px] font-mono opacity-50">TEAM_B</span>
          </div>
        </div>

        {isAdmin && (
          <div className="flex justify-center gap-4 border-t border-[#E4E3E0]/10 pt-6">
            <button 
              onClick={() => updateDoc(doc(db, 'matches', match.id), { status: 'live', isPaused: !match.isPaused })}
              className="flex items-center gap-2 px-6 py-2 bg-[#E4E3E0] text-zinc-900 font-mono text-sm hover:bg-zinc-200"
            >
              {match.isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              {match.isPaused ? 'START_CLOCK' : 'PAUSE_CLOCK'}
            </button>
            <button 
              onClick={() => updateDoc(doc(db, 'matches', match.id), { half: match.half === 1 ? 2 : 1, clock: 420, isPaused: true })}
              className="flex items-center gap-2 px-6 py-2 border border-[#E4E3E0] font-mono text-sm hover:bg-[#E4E3E0]/10"
            >
              <RotateCcw className="w-4 h-4" />
              SWITCH_HALF
            </button>
            <button 
              onClick={() => updateDoc(doc(db, 'matches', match.id), { type: match.type === 'shootout' ? 'group' : 'shootout' })}
              className={cn("flex items-center gap-2 px-6 py-2 border font-mono text-sm transition-colors", 
                match.type === 'shootout' ? "bg-amber-500 text-white border-amber-500" : "border-[#E4E3E0] hover:bg-[#E4E3E0]/10"
              )}
            >
              <Activity className="w-4 h-4" />
              {match.type === 'shootout' ? 'EXIT_SHOOTOUT' : 'START_SHOOTOUT'}
            </button>
            <button 
              onClick={() => updateDoc(doc(db, 'matches', match.id), { status: 'finished', isPaused: true })}
              className="flex items-center gap-2 px-6 py-2 border border-red-500 text-red-500 font-mono text-sm hover:bg-red-500/10"
            >
              FINISH_MATCH
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Team 1 Controls */}
        <div className="space-y-4">
          <h4 className="font-mono text-xs uppercase border-b border-zinc-900 pb-1">{t1?.name} ROSTER</h4>
          <div className="grid grid-cols-1 gap-2">
            {p1.map(p => (
              <div key={p.id} className="group border border-zinc-900 p-2 flex items-center justify-between bg-white">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 flex items-center justify-center bg-zinc-900 text-[#E4E3E0] text-[10px] font-mono">
                    {p.number > 0 ? p.number : '-'}
                  </span>
                  <span className="font-bold text-sm uppercase">{p.name} {p.isGK && <span className="text-[10px] text-emerald-600 font-mono ml-1">[GK]</span>}</span>
                </div>
                {isAdmin && (
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => logEvent('goal', p.id, t1!.id)} className="p-1 hover:bg-zinc-100 text-emerald-600" title="Goal"><Activity className="w-4 h-4" /></button>
                    <button onClick={() => logEvent('card_green', p.id, t1!.id)} className="p-1 hover:bg-zinc-100 text-emerald-500" title="Green Card">G</button>
                    <button onClick={() => logEvent('card_yellow', p.id, t1!.id)} className="p-1 hover:bg-zinc-100 text-yellow-500" title="Yellow Card">Y</button>
                    <button onClick={() => logEvent('card_red', p.id, t1!.id)} className="p-1 hover:bg-zinc-100 text-red-500" title="Red Card">R</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Event Log */}
        <div className="space-y-4">
          <h4 className="font-mono text-xs uppercase border-b border-zinc-900 pb-1 flex items-center gap-2">
            <History className="w-3 h-3" /> LIVE_EVENT_LOG
          </h4>
          <div className="border border-zinc-900 h-[400px] overflow-y-auto bg-zinc-50 p-2 space-y-2">
            {events.map(e => {
              const p = players.find(player => player.id === e.playerId);
              const t = teams.find(team => team.id === e.teamId);
              return (
                <div key={e.id} className="flex items-center justify-between text-[11px] font-mono p-2 border-b border-zinc-200 last:border-0">
                  <div className="flex items-center gap-2">
                    <span className="opacity-50">[{formatTime(e.matchTime)}]</span>
                    <span className={cn("font-bold uppercase", e.type === 'goal' ? "text-emerald-600" : "text-zinc-900")}>
                      {e.type.replace('_', ' ')}:
                    </span>
                    <span>{p?.name} ({t?.name})</span>
                  </div>
                  {isAdmin && (
                    <button onClick={() => deleteEvent(e)} className="text-red-500 hover:bg-red-50 p-1">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
            {events.length === 0 && (
              <div className="h-full flex items-center justify-center opacity-30 text-[10px] font-mono">
                WAITING_FOR_EVENTS...
              </div>
            )}
          </div>
        </div>

        {/* Team 2 Controls */}
        <div className="space-y-4">
          <h4 className="font-mono text-xs uppercase border-b border-zinc-900 pb-1">{t2?.name} ROSTER</h4>
          <div className="grid grid-cols-1 gap-2">
            {p2.map(p => (
              <div key={p.id} className="group border border-zinc-900 p-2 flex items-center justify-between bg-white">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 flex items-center justify-center bg-zinc-900 text-[#E4E3E0] text-[10px] font-mono">
                    {p.number > 0 ? p.number : '-'}
                  </span>
                  <span className="font-bold text-sm uppercase">{p.name} {p.isGK && <span className="text-[10px] text-emerald-600 font-mono ml-1">[GK]</span>}</span>
                </div>
                {isAdmin && (
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => logEvent('goal', p.id, t2!.id)} className="p-1 hover:bg-zinc-100 text-emerald-600" title="Goal"><Activity className="w-4 h-4" /></button>
                    <button onClick={() => logEvent('card_green', p.id, t2!.id)} className="p-1 hover:bg-zinc-100 text-emerald-500" title="Green Card">G</button>
                    <button onClick={() => logEvent('card_yellow', p.id, t2!.id)} className="p-1 hover:bg-zinc-100 text-yellow-500" title="Yellow Card">Y</button>
                    <button onClick={() => logEvent('card_red', p.id, t2!.id)} className="p-1 hover:bg-zinc-100 text-red-500" title="Red Card">R</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Leaderboard({ teams, players }: { teams: Team[], players: Player[] }) {
  const [events, setEvents] = useState<MatchEvent[]>([]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'events'), (s) => {
      setEvents(s.docs.map(d => ({ id: d.id, ...d.data() } as MatchEvent)));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'events'));
    return unsub;
  }, []);

  const playerStats = players.map(p => {
    const pEvents = events.filter(e => e.playerId === p.id);
    return {
      ...p,
      goals: pEvents.filter(e => e.type === 'goal').length,
      assists: pEvents.filter(e => e.type === 'assist').length,
      cards: {
        green: pEvents.filter(e => e.type === 'card_green').length,
        yellow: pEvents.filter(e => e.type === 'card_yellow').length,
        red: pEvents.filter(e => e.type === 'card_red').length,
      }
    };
  }).sort((a, b) => b.goals - a.goals);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-8"
    >
      <h2 className="text-3xl font-serif italic border-b border-zinc-900 pb-2">Tournament Leaderboard</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-4">
          <h3 className="text-xl font-bold uppercase tracking-tight">Top Scorers</h3>
          <div className="border border-zinc-900 bg-white">
            <div className="grid grid-cols-4 p-2 border-b border-zinc-900 bg-zinc-900 text-[#E4E3E0] text-[10px] font-mono">
              <span className="col-span-2">PLAYER</span>
              <span className="text-center">GOALS</span>
              <span className="text-center">CARDS</span>
            </div>
            {playerStats.slice(0, 10).map((p, i) => (
              <div key={p.id} className="grid grid-cols-4 p-3 border-b border-zinc-100 last:border-0 items-center">
                <div className="col-span-2 flex items-center gap-3">
                  <span className="text-xs font-mono opacity-30">{i + 1}.</span>
                  <span className="font-bold text-sm uppercase">{p.name}</span>
                </div>
                <span className="text-center font-mono font-bold">{p.goals}</span>
                <div className="flex justify-center gap-1">
                  {p.cards.green > 0 && <span className="w-2 h-2 bg-emerald-500 rounded-full" title="Green" />}
                  {p.cards.yellow > 0 && <span className="w-2 h-2 bg-yellow-500 rounded-full" title="Yellow" />}
                  {p.cards.red > 0 && <span className="w-2 h-2 bg-red-500 rounded-full" title="Red" />}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-xl font-bold uppercase tracking-tight">Team Standings</h3>
          <div className="border border-zinc-900 bg-white">
            <div className="grid grid-cols-4 p-2 border-b border-zinc-900 bg-zinc-900 text-[#E4E3E0] text-[10px] font-mono">
              <span className="col-span-2">TEAM</span>
              <span className="text-center">GOALS</span>
              <span className="text-center">GP</span>
            </div>
            {teams.sort((a, b) => b.goalsScored - a.goalsScored).map((t, i) => (
              <div key={t.id} className="grid grid-cols-4 p-3 border-b border-zinc-100 last:border-0 items-center">
                <div className="col-span-2 flex items-center gap-3">
                  <span className="text-xs font-mono opacity-30">{i + 1}.</span>
                  <span className="font-bold text-sm uppercase">{t.name}</span>
                </div>
                <span className="text-center font-mono font-bold">{t.goalsScored}</span>
                <span className="text-center font-mono opacity-50">-</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function SetupView({ tournaments, teams, players }: { tournaments: Tournament[], teams: Team[], players: Player[] }) {
  const [newTName, setNewTName] = useState('');
  const [newTDiv, setNewTDiv] = useState<'Boys' | 'Girls'>('Boys');
  const [newTeamName, setNewTeamName] = useState<{ [key: string]: string }>({});
  const [newPlayerName, setNewPlayerName] = useState<{ [key: string]: string }>({});
  const [newPlayerNum, setNewPlayerNum] = useState<{ [key: string]: string }>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editNum, setEditNum] = useState('');

  const deleteTournament = async (tId: string) => {
    if (deletingId !== tId) {
      setDeletingId(tId);
      setTimeout(() => setDeletingId(null), 3000);
      return;
    }

    try {
      await deleteDoc(doc(db, 'tournaments', tId));
      const teamsToDel = teams.filter(t => t.tournamentId === tId);
      for (const team of teamsToDel) {
        await deleteDoc(doc(db, 'teams', team.id));
        const playersToDel = players.filter(p => p.teamId === team.id);
        for (const p of playersToDel) {
          await deleteDoc(doc(db, 'players', p.id));
        }
      }
      const matchesSnap = await getDocs(query(collection(db, 'matches'), where('tournamentId', '==', tId)));
      for (const mDoc of matchesSnap.docs) {
        await deleteDoc(doc(db, 'matches', mDoc.id));
        const eventsSnap = await getDocs(query(collection(db, 'events'), where('matchId', '==', mDoc.id)));
        for (const eDoc of eventsSnap.docs) {
          await deleteDoc(doc(db, 'events', eDoc.id));
        }
      }
      setDeletingId(null);
    } catch (e) { handleFirestoreError(e, OperationType.DELETE, 'tournaments'); }
  };

  const createTournament = async () => {
    if (!newTName) return;
    try {
      await addDoc(collection(db, 'tournaments'), {
        name: newTName,
        division: newTDiv,
        status: 'upcoming'
      });
      setNewTName('');
    } catch (e) { handleFirestoreError(e, OperationType.CREATE, 'tournaments'); }
  };

  const addTeam = async (tId: string) => {
    const name = newTeamName[tId];
    if (!name) return;
    try {
      await addDoc(collection(db, 'teams'), {
        name,
        tournamentId: tId,
        group: 'A',
        goalsScored: 0
      });
      setNewTeamName({ ...newTeamName, [tId]: '' });
    } catch (e) { handleFirestoreError(e, OperationType.CREATE, 'teams'); }
  };

  const updateTeam = async (teamId: string) => {
    if (!editValue) return;
    try {
      await updateDoc(doc(db, 'teams', teamId), { name: editValue });
      setEditingTeamId(null);
    } catch (e) { handleFirestoreError(e, OperationType.UPDATE, 'teams'); }
  };

  const deleteTeam = async (teamId: string) => {
    try {
      await deleteDoc(doc(db, 'teams', teamId));
      const playersToDel = players.filter(p => p.teamId === teamId);
      for (const p of playersToDel) {
        await deleteDoc(doc(db, 'players', p.id));
      }
    } catch (e) { handleFirestoreError(e, OperationType.DELETE, 'teams'); }
  };

  const addPlayer = async (teamId: string) => {
    const name = newPlayerName[teamId];
    const num = newPlayerNum[teamId];
    if (!name) return;
    try {
      await addDoc(collection(db, 'players'), {
        name,
        teamId,
        number: num ? parseInt(num) : 0,
        isGK: false
      });
      setNewPlayerName({ ...newPlayerName, [teamId]: '' });
      setNewPlayerNum({ ...newPlayerNum, [teamId]: '' });
    } catch (e) { handleFirestoreError(e, OperationType.CREATE, 'players'); }
  };

  const updatePlayer = async (playerId: string) => {
    if (!editValue) return;
    try {
      await updateDoc(doc(db, 'players', playerId), { 
        name: editValue,
        number: editNum ? parseInt(editNum) : 0
      });
      setEditingPlayerId(null);
    } catch (e) { handleFirestoreError(e, OperationType.UPDATE, 'players'); }
  };

  const deletePlayer = async (playerId: string) => {
    try {
      await deleteDoc(doc(db, 'players', playerId));
    } catch (e) { handleFirestoreError(e, OperationType.DELETE, 'players'); }
  };

  const toggleGK = async (player: Player) => {
    try {
      await updateDoc(doc(db, 'players', player.id), { isGK: !player.isGK });
    } catch (e) { handleFirestoreError(e, OperationType.UPDATE, 'players'); }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-12"
    >
      <section className="space-y-4">
        <h3 className="text-2xl font-bold border-b border-zinc-900 pb-2 uppercase tracking-tighter">Tournament Management</h3>
        <div className="flex flex-col md:flex-row gap-4 items-end bg-white p-6 border border-zinc-900">
          <div className="flex-1 w-full space-y-1">
            <label className="text-[10px] font-mono uppercase opacity-50">Tournament Name</label>
            <input 
              value={newTName}
              onChange={e => setNewTName(e.target.value)}
              placeholder="e.g. Summer Cup 2026"
              className="w-full p-2 border border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900"
            />
          </div>
          <div className="w-full md:w-auto space-y-1">
            <label className="text-[10px] font-mono uppercase opacity-50">Division</label>
            <select 
              value={newTDiv}
              onChange={e => setNewTDiv(e.target.value as any)}
              className="w-full p-2 border border-zinc-900 focus:outline-none"
            >
              <option value="Boys">Boys</option>
              <option value="Girls">Girls</option>
            </select>
          </div>
          <button 
            onClick={createTournament}
            className="w-full md:w-auto px-6 py-2 bg-zinc-900 text-[#E4E3E0] font-mono text-sm hover:bg-zinc-800"
          >
            CREATE_TOURNAMENT
          </button>
        </div>
      </section>

      <section className="space-y-4">
        <h3 className="text-2xl font-bold border-b border-zinc-900 pb-2 uppercase tracking-tighter">Teams & Players</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {tournaments.map(t => (
            <div key={t.id} className="border border-zinc-900 p-4 bg-white">
              <div className="flex justify-between items-center mb-4 border-b border-zinc-100 pb-2">
                <h4 className="font-bold uppercase">{t.name}</h4>
                <div className="flex items-center gap-2">
                  <select 
                    value={t.status}
                    onChange={async (e) => {
                      try {
                        await updateDoc(doc(db, 'tournaments', t.id), { status: e.target.value });
                      } catch (err) { handleFirestoreError(err, OperationType.UPDATE, 'tournaments'); }
                    }}
                    className="text-[10px] font-mono border border-zinc-900 bg-white px-1"
                  >
                    <option value="upcoming">UPCOMING</option>
                    <option value="active">ACTIVE</option>
                    <option value="finished">FINISHED</option>
                  </select>
                  <button 
                    onClick={() => deleteTournament(t.id)}
                    className={cn(
                      "text-[10px] font-mono px-2 py-1 border transition-colors",
                      deletingId === t.id 
                        ? "bg-red-600 text-white border-red-600" 
                        : "border-red-200 text-red-400 hover:border-red-600 hover:text-red-600"
                    )}
                  >
                    {deletingId === t.id ? 'CONFIRM_DELETE?' : 'DELETE_TOURNAMENT'}
                  </button>
                </div>
              </div>
              
              <div className="mb-6 space-y-2">
                <div className="flex gap-2">
                  <input 
                    value={newTeamName[t.id] || ''}
                    onChange={e => setNewTeamName({ ...newTeamName, [t.id]: e.target.value })}
                    placeholder="Team Name"
                    className="flex-1 p-1 text-xs border border-zinc-300 focus:outline-none focus:border-zinc-900"
                  />
                  <button 
                    onClick={() => addTeam(t.id)}
                    className="text-[10px] font-mono bg-zinc-900 text-[#E4E3E0] px-3 py-1 hover:bg-zinc-800"
                  >
                    ADD_TEAM
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {teams.filter(team => team.tournamentId === t.id).map(team => (
                  <div key={team.id} className="p-3 border border-zinc-200 bg-zinc-50 group/team">
                    <div className="flex justify-between items-center mb-3">
                      {editingTeamId === team.id ? (
                        <div className="flex gap-2 w-full">
                          <input 
                            autoFocus
                            value={editValue}
                            onChange={e => setEditValue(e.target.value)}
                            className="flex-1 p-1 text-sm border border-zinc-900 focus:outline-none"
                          />
                          <button onClick={() => updateTeam(team.id)} className="text-[10px] bg-zinc-900 text-white px-2">SAVE</button>
                          <button onClick={() => setEditingTeamId(null)} className="text-[10px] border border-zinc-900 px-2">X</button>
                        </div>
                      ) : (
                        <>
                          <span className="text-sm font-bold uppercase">{team.name}</span>
                          <div className="flex gap-2 opacity-0 group-hover/team:opacity-100 transition-opacity">
                            <button 
                              onClick={() => { setEditingTeamId(team.id); setEditValue(team.name); }}
                              className="text-zinc-400 hover:text-zinc-900"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                            <button 
                              onClick={() => deleteTeam(team.id)}
                              className="text-zinc-400 hover:text-red-600"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                    
                    <div className="flex gap-2 mb-3">
                      <input 
                        value={newPlayerName[team.id] || ''}
                        onChange={e => setNewPlayerName({ ...newPlayerName, [team.id]: e.target.value })}
                        placeholder="Player Name"
                        className="flex-1 p-1 text-[10px] border border-zinc-300 focus:outline-none"
                      />
                      <input 
                        value={newPlayerNum[team.id] || ''}
                        onChange={e => setNewPlayerNum({ ...newPlayerNum, [team.id]: e.target.value })}
                        placeholder="#"
                        className="w-10 p-1 text-[10px] border border-zinc-300 focus:outline-none text-center"
                      />
                      <button 
                        onClick={() => addPlayer(team.id)}
                        className="text-[9px] font-mono border border-zinc-900 px-2 py-1 hover:bg-zinc-900 hover:text-[#E4E3E0]"
                      >
                        + PLAYER
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {players.filter(p => p.teamId === team.id).map(p => (
                        <div key={p.id} className="group/player relative">
                          {editingPlayerId === p.id ? (
                            <div className="flex gap-1 bg-white p-1 border border-zinc-900 z-10">
                              <input 
                                value={editNum}
                                onChange={e => setEditNum(e.target.value)}
                                className="w-8 p-0.5 text-[10px] border border-zinc-200"
                              />
                              <input 
                                value={editValue}
                                onChange={e => setEditValue(e.target.value)}
                                className="w-24 p-0.5 text-[10px] border border-zinc-200"
                              />
                              <button onClick={() => updatePlayer(p.id)} className="text-[8px] bg-zinc-900 text-white px-1">OK</button>
                            </div>
                          ) : (
                            <span className={cn(
                              "text-[10px] font-mono px-1 border border-zinc-200 flex items-center gap-1 cursor-pointer transition-colors",
                              p.isGK ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-white"
                            )}>
                              {p.number > 0 && <span className="opacity-50">#{p.number}</span>}
                              <span>{p.name}</span>
                              {p.isGK && <span className="text-[8px] font-bold">GK</span>}
                              
                              <div className="hidden group-hover/player:flex absolute -top-6 left-0 bg-zinc-900 text-white p-1 gap-2 rounded shadow-lg z-20">
                                <button onClick={() => { setEditingPlayerId(p.id); setEditValue(p.name); setEditNum(p.number.toString()); }} className="hover:text-amber-400"><Edit2 className="w-3 h-3" /></button>
                                <button onClick={() => toggleGK(p)} className={cn("hover:text-emerald-400", p.isGK && "text-emerald-400")}><Shield className="w-3 h-3" /></button>
                                <button onClick={() => deletePlayer(p.id)} className="hover:text-red-400"><Trash2 className="w-3 h-3" /></button>
                              </div>
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </motion.div>
  );
}
