import { RuleError, StaleError, type GameRules, type Pid } from './types';

/** Veritabanında tek parça hâlinde saklanan oyun kaydı. */
export interface Envelope<S = any> {
  players: Pid[];
  out: Pid[];
  game: S;
  /** Başlangıçtan beri yapılan işlem sayısı. */
  moves: number;
  /** Geri alma ve baştan başlatmada artar; aynı adıma dönülünce süre baştan başlar. */
  epoch: number;
  /** Geri alınınca dönülecek geçmiş kaydı. */
  undoTo: number | null;
  /** Son işlemlerin kimlikleri: bağlantı gidip gelince aynı hamle iki kez işlenmesin. */
  acts: string[];
  /** Son işlemi yapan kişi (yönetici düğmelerinde gösterilir). */
  last: { pid: Pid; kind: 'act' | 'skip' | 'timeout' | 'leave' | 'join' | 'finish' } | null;
  ranking: Pid[][] | null;
  /** Başlatırken seçilen seçenek; baştan başlatınca da geçerlidir. */
  option?: string;
}

const KEEP_ACTS = 40;

export function start(rules: GameRules, players: Pid[], option?: string): Envelope {
  return {
    players: [...players], out: [], game: rules.start(players, option),
    moves: 0, epoch: 0, undoTo: null, acts: [], last: null, ranking: null,
    ...(option !== undefined && { option }),
  };
}

export const inGame = (env: Envelope): Pid[] => env.players.filter((p) => !env.out.includes(p));

export function waiting(rules: GameRules, env: Envelope): Pid[] {
  if (env.ranking) return [];
  return rules.waiting(env.game).filter((p) => !env.out.includes(p));
}

export const stepKey = (rules: GameRules, env: Envelope): string => rules.step(env.game);

export type Op =
  | { type: 'act'; pid: Pid; step: string; action: unknown }
  | { type: 'skip' | 'timeout'; pid: Pid; step: string }
  | { type: 'leave' | 'join' | 'finish'; pid: Pid }
  | { type: 'restart' };

/**
 * İşlemi uygular ve yeni kaydı döndürür. `rev`, şimdiki kaydın sürümüdür;
 * önceki hâl geçmişe bu numarayla yazılır ve geri alma oraya döner.
 */
export function apply(rules: GameRules, env: Envelope, rev: number, id: string, op: Op): Envelope {
  const acts = [...env.acts, id].slice(-KEEP_ACTS);

  if (op.type === 'restart') {
    return { ...start(rules, env.players, env.option), epoch: env.epoch + 1, undoTo: rev, acts };
  }
  if (env.ranking) throw new StaleError('Oyun bitti');

  let game = env.game;
  let out = env.out;
  let ranking: Pid[][] | null = null;
  switch (op.type) {
    case 'act':
    case 'skip':
    case 'timeout':
      if (rules.step(game) !== op.step) throw new StaleError('Oyun ilerledi');
      if (!waiting(rules, env).includes(op.pid)) throw new StaleError('Sıra bu kişide değil');
      game = op.type === 'act' ? rules.act(game, op.pid, op.action) : rules.skip(game, op.pid);
      break;
    case 'leave':
      if (!inGame(env).includes(op.pid)) throw new StaleError('Zaten oyunda değil');
      if (inGame(env).length <= 2) throw new RuleError('Oyunda en az iki kişi kalmalı.');
      game = rules.leave(game, op.pid);
      out = [...out, op.pid];
      break;
    case 'join':
      if (!out.includes(op.pid)) throw new StaleError('Zaten oyunda');
      game = rules.join(game, op.pid);
      out = out.filter((p) => p !== op.pid);
      break;
    case 'finish':
      ranking = rules.finish?.(game) ?? null;
      if (!ranking) throw new RuleError('Henüz sayılacak puan yok.');
      break;
  }
  return {
    ...env, out, game, acts,
    moves: env.moves + 1, undoTo: rev, last: { pid: op.pid, kind: op.type },
    ranking: ranking ?? rules.ranking(game),
  };
}

/** Önceki kaydı geri getirir. İşlem kimlikleri korunur ki geri alınan hamle yeniden gelmesin. */
export function undo(env: Envelope, previous: Envelope, id: string): Envelope {
  return { ...previous, epoch: env.epoch + 1, acts: [...env.acts, id].slice(-KEEP_ACTS) };
}
