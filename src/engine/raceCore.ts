import type { RacerState } from '../types';

export type RaceOutcomeKind = 'won' | 'finished' | 'lost' | 'timeout';

export interface RankedRacer extends RacerState {
  rank: number;
  isLast: boolean;
  gapFromLeaderPct: number;
  gapFromAheadPct: number;
  gapFromLeaderMs: number | null;
}

export interface RaceOutcomeSummary {
  kind: RaceOutcomeKind;
  headline: string;
  subheadline: string;
  rank: number;
  totalRacers: number;
  opponentsBeaten: number;
  opponentsAhead: number;
  player: RankedRacer | null;
  winner: RankedRacer | null;
  gapFromWinnerPct: number;
  gapFromWinnerMs: number | null;
  marginOfVictoryMs: number | null;
  marginOfVictoryPct: number;
  ranked: RankedRacer[];
}

export interface RaceEventNotification {
  id: number;
  kind: 'overtake' | 'overtaken' | 'took-lead' | 'lost-lead' | 'dropped-last' | 'finished';
  message: string;
}

export function formatOrdinal(n: number): string {
  const s = ['TH', 'ST', 'ND', 'RD'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

export function formatRankBadge(rank: number, total: number): string {
  if (total > 1 && rank === total) return 'LAST';
  return formatOrdinal(rank);
}

export function formatLiveRankMessage(rank: number, total: number): string {
  if (total <= 1) return 'SOLO TIME TRIAL';
  if (rank === 1) return 'YOU ARE IN 1ST PLACE.';
  if (rank === total) return 'YOU ARE CURRENTLY LAST.';
  return `YOU ARE IN ${formatOrdinal(rank)} PLACE.`;
}

/**
 * Deterministic seeded PRNG (Mulberry32) for reproducible, fair races.
 */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Authoritative RaceRankingManager:
 * 1. Finished racers ALWAYS rank above unfinished racers.
 * 2. Among finished racers: sorted strictly by finishTimeMs ascending.
 * 3. Among unfinished racers: sorted strictly by quantized progress (0.01%) descending.
 * 4. Tie-breakers: completed count (words/letters), then deterministic id.
 * Never ranks by WPM alone.
 */
export const RaceRankingManager = {
  rankRacers(racers: RacerState[]): RankedRacer[] {
    if (racers.length === 0) return [];

    const sorted = [...racers].sort((a, b) => {
      // 1. Finished always ahead of unfinished
      if (a.finished && !b.finished) return -1;
      if (!a.finished && b.finished) return 1;

      // 2. Both finished: exact finish timestamp ascending
      if (a.finished && b.finished) {
        const ta = a.finishTimeMs ?? Number.POSITIVE_INFINITY;
        const tb = b.finishTimeMs ?? Number.POSITIVE_INFINITY;
        if (Math.abs(ta - tb) > 0.5) return ta - tb;
        return a.id.localeCompare(b.id);
      }

      // 3. Both unfinished: quantized valid progress descending (prevents float flicker)
      const pa = Math.round(Math.max(0, Math.min(100, a.progress)) * 100);
      const pb = Math.round(Math.max(0, Math.min(100, b.progress)) * 100);
      if (pa !== pb) return pb - pa;

      // 4. Deterministic tie-breakers
      const doneA = (a.correctLetters ?? a.completedWords ?? 0);
      const doneB = (b.correctLetters ?? b.completedWords ?? 0);
      if (doneA !== doneB) return doneB - doneA;
      return a.id.localeCompare(b.id);
    });

    const leader = sorted[0];
    const total = sorted.length;

    return sorted.map((r, idx) => {
      const ahead = idx > 0 ? sorted[idx - 1] : null;
      const gapFromLeaderPct = Number(Math.max(0, leader.progress - r.progress).toFixed(1));
      const gapFromAheadPct = ahead ? Number(Math.max(0, ahead.progress - r.progress).toFixed(1)) : 0;
      const gapFromLeaderMs =
        r.finished && leader.finished && r.finishTimeMs != null && leader.finishTimeMs != null
          ? Math.max(0, Math.round(r.finishTimeMs - leader.finishTimeMs))
          : null;

      return {
        ...r,
        position: idx + 1,
        rank: idx + 1,
        isLast: total > 1 && idx === total - 1,
        gapFromLeaderPct,
        gapFromAheadPct,
        gapFromLeaderMs,
      };
    });
  },
};

/**
 * Authoritative RaceResultManager:
 * Guarantees the game NEVER reports a victory unless the player truly finished P1.
 * Distinguishes: won | finished (2nd..N-1) | lost (last) | timeout (unfinished).
 */
export const RaceResultManager = {
  evaluateOutcome(
    racers: RacerState[],
    playerId?: string,
    timerExpired = false
  ): RaceOutcomeSummary {
    const ranked = RaceRankingManager.rankRacers(racers);
    const totalRacers = ranked.length;
    const winner = ranked[0] || null;
    const player =
      (playerId ? ranked.find((r) => r.id === playerId) : ranked.find((r) => r.isPlayer)) ||
      null;

    if (!player || totalRacers === 0) {
      return {
        kind: timerExpired ? 'timeout' : 'finished',
        headline: timerExpired ? "TIME'S UP!" : 'RACE COMPLETE',
        subheadline: 'No player telemetry found.',
        rank: 0,
        totalRacers,
        opponentsBeaten: 0,
        opponentsAhead: 0,
        player: null,
        winner,
        gapFromWinnerPct: 0,
        gapFromWinnerMs: null,
        marginOfVictoryMs: null,
        marginOfVictoryPct: 0,
        ranked,
      };
    }

    const rank = player.rank;
    const opponentsAhead = Math.max(0, rank - 1);
    const opponentsBeaten = Math.max(0, totalRacers - rank);

    const runnerUp = totalRacers > 1 ? ranked[1] : null;
    const marginOfVictoryMs =
      rank === 1 && player.finished && runnerUp?.finished && player.finishTimeMs != null && runnerUp.finishTimeMs != null
        ? Math.max(0, Math.round(runnerUp.finishTimeMs - player.finishTimeMs))
        : null;
    const marginOfVictoryPct =
      rank === 1 && runnerUp ? Number(Math.max(0, player.progress - runnerUp.progress).toFixed(1)) : 0;

    // Incomplete race (timer expired before player crossed 100%)
    if (timerExpired && !player.finished) {
      return {
        kind: 'timeout',
        headline: "TIME'S UP!",
        subheadline: `Race not completed · Finished at ${Math.round(player.progress)}% (${formatOrdinal(rank)} of ${totalRacers})`,
        rank,
        totalRacers,
        opponentsBeaten,
        opponentsAhead,
        player,
        winner,
        gapFromWinnerPct: player.gapFromLeaderPct,
        gapFromWinnerMs: null,
        marginOfVictoryMs: null,
        marginOfVictoryPct: 0,
        ranked,
      };
    }

    // Strict P1 Victory Check: must be rank 1 AND actually finished (or sole leader when all done)
    if (rank === 1 && (player.finished || totalRacers === 1)) {
      return {
        kind: 'won',
        headline: 'YOU WON!',
        subheadline:
          totalRacers === 1
            ? 'Solo sprint completed cleanly.'
            : `1st place out of ${totalRacers} racers!`,
        rank,
        totalRacers,
        opponentsBeaten,
        opponentsAhead,
        player,
        winner,
        gapFromWinnerPct: 0,
        gapFromWinnerMs: 0,
        marginOfVictoryMs,
        marginOfVictoryPct,
        ranked,
      };
    }

    // Last place (for 2+ participants)
    if (totalRacers > 1 && rank === totalRacers) {
      return {
        kind: 'lost',
        headline: 'YOU LOST!',
        subheadline: `Finished last (${formatOrdinal(rank)} of ${totalRacers}) · ${opponentsAhead} opponent${opponentsAhead === 1 ? '' : 's'} finished ahead.`,
        rank,
        totalRacers,
        opponentsBeaten,
        opponentsAhead,
        player,
        winner,
        gapFromWinnerPct: player.gapFromLeaderPct,
        gapFromWinnerMs: player.gapFromLeaderMs,
        marginOfVictoryMs: null,
        marginOfVictoryPct: 0,
        ranked,
      };
    }

    // Middle finishing positions (2nd, 3rd, 4th, ...)
    const ord = formatOrdinal(rank);
    return {
      kind: 'finished',
      headline: `YOU FINISHED ${ord}!`,
      subheadline: `Beat ${opponentsBeaten} opponent${opponentsBeaten === 1 ? '' : 's'} · ${opponentsAhead} ahead of you.`,
      rank,
      totalRacers,
      opponentsBeaten,
      opponentsAhead,
      player,
      winner,
      gapFromWinnerPct: player.gapFromLeaderPct,
      gapFromWinnerMs: player.gapFromLeaderMs,
      marginOfVictoryMs: null,
      marginOfVictoryPct: 0,
      ranked,
    };
  },
};

/**
 * Tracks real rank transitions and emits clean non-spammy notifications.
 */
export class RaceEventTracker {
  private prevRank: number | null = null;
  private prevFinished = false;
  private seq = 0;

  public reset() {
    this.prevRank = null;
    this.prevFinished = false;
  }

  public update(ranked: RankedRacer[], playerId?: string): RaceEventNotification | null {
    const me = playerId ? ranked.find((r) => r.id === playerId) : ranked.find((r) => r.isPlayer);
    if (!me || ranked.length < 2) return null;

    let event: RaceEventNotification | null = null;

    if (me.finished && !this.prevFinished) {
      this.prevFinished = true;
      this.prevRank = me.rank;
      event = {
        id: ++this.seq,
        kind: 'finished',
        message: `Finished! You crossed the line in ${formatOrdinal(me.rank)} place.`,
      };
      return event;
    }

    if (this.prevRank !== null && me.rank !== this.prevRank) {
      const total = ranked.length;
      if (me.rank === 1) {
        event = { id: ++this.seq, kind: 'took-lead', message: 'You took 1st place!' };
      } else if (this.prevRank === 1) {
        event = { id: ++this.seq, kind: 'lost-lead', message: `You dropped to ${formatOrdinal(me.rank)} place.` };
      } else if (me.rank === total) {
        event = { id: ++this.seq, kind: 'dropped-last', message: 'You moved into last place.' };
      } else if (me.rank < this.prevRank) {
        const passed = ranked.find((r) => r.rank === me.rank + 1);
        event = {
          id: ++this.seq,
          kind: 'overtake',
          message: passed ? `Overtake! You passed ${passed.name}.` : `Moved up to ${formatOrdinal(me.rank)}!`,
        };
      } else {
        const passer = ranked.find((r) => r.rank === me.rank - 1);
        event = {
          id: ++this.seq,
          kind: 'overtaken',
          message: passer ? `${passer.name} overtook you.` : `Dropped to ${formatOrdinal(me.rank)}.`,
        };
      }
    }

    this.prevRank = me.rank;
    return event;
  }
}
