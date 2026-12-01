import {
  ShieldCheck,
  Sparkles,
  Heart,
  Zap,
  ArrowRight,
  BookOpen,
  Trophy,
} from 'lucide-react';
import type { AdaptiveMathState, GamePhase, PowerUpKind } from '../shared/types';

interface MathModalProps {
  phase: GamePhase;
  level: number;
  isBossStage: boolean;
  bossStageNumber: number;
  math: AdaptiveMathState;
  onChoose: (choice: number) => void;
  onSkip: () => void;
  onAcknowledge: () => void;
}

function getPrizeName(reward: PowerUpKind | 'REVIVE' | 'BOSS_RETRY'): string {
  switch (reward) {
    case 'TRIPLE':
      return 'Triple Blaster';
    case 'RAPID':
      return 'Rapid Fire';
    case 'SHIELD':
      return 'Energy Shield';
    case 'HEART':
      return '+1 Extra Life';
    default:
      return 'Shield Recharge';
  }
}

function getNextStageLabel(
  level: number,
  isBossStage: boolean,
): { clearedLabel: string; nextLabel: string; actionVerb: string } {
  if (isBossStage) {
    const bossNum = Math.max(1, Math.floor(level / 3));
    return {
      clearedLabel: `Boss ${bossNum} Defeated`,
      nextLabel: `Level ${level + 1}`,
      actionVerb: 'Start',
    };
  }
  if (level % 3 === 0) {
    const nextBoss = Math.floor(level / 3);
    return {
      clearedLabel: `Level ${level} Cleared`,
      nextLabel: `Boss ${nextBoss}`,
      actionVerb: 'Fight',
    };
  }
  return {
    clearedLabel: `Level ${level} Cleared`,
    nextLabel: `Level ${level + 1}`,
    actionVerb: 'Start',
  };
}

function getRewardDescription(
  phase: GamePhase,
  level: number,
  isBossStage: boolean,
  math: AdaptiveMathState,
) {
  const reward = math.rewardPending;
  const prizeName = getPrizeName(reward);
  const { clearedLabel, nextLabel } = getNextStageLabel(level, isBossStage);

  if (phase === 'LEVEL_GATE') {
    if (math.showExplanation) {
      return {
        title: `Let's Walk Through It`,
        subtitle: `Here is how to solve this problem before ${nextLabel}:`,
        icon: BookOpen,
        accent: 'text-amber-300',
      };
    }
    if (math.wrongAttemptsOnPrompt === 1) {
      return {
        title: `${clearedLabel} · 2nd Try`,
        subtitle: `Solve this to advance to ${nextLabel} (no prize this round).`,
        icon: ArrowRight,
        accent: 'text-cyan-300',
      };
    }
    return {
      title: `${clearedLabel} · Prize Gate`,
      subtitle: `Solve on your 1st try to win ${prizeName} (+300 pts) for ${nextLabel}!`,
      icon: Trophy,
      accent: 'text-amber-300',
    };
  }

  switch (reward) {
    case 'REVIVE':
      return {
        title: 'Math Shield Rescue',
        subtitle: 'Solve to restore +2 lives and energy shields!',
        icon: Heart,
        accent: 'text-emerald-400',
      };
    case 'BOSS_RETRY':
      return {
        title: 'Boss Second Chance',
        subtitle: 'Solve to recharge shields and jump back into the Boss battle!',
        icon: ShieldCheck,
        accent: 'text-amber-400',
      };
    case 'TRIPLE':
      return {
        title: 'Math Bonus · Triple Blaster',
        subtitle: 'Solve this equation to unlock Triple Blaster (+250 pts)!',
        icon: Sparkles,
        accent: 'text-cyan-400',
      };
    case 'RAPID':
      return {
        title: 'Math Bonus · Rapid Fire',
        subtitle: 'Solve this equation to unlock Rapid Fire (+250 pts)!',
        icon: Zap,
        accent: 'text-amber-400',
      };
    case 'SHIELD':
      return {
        title: 'Math Bonus · Energy Shield',
        subtitle: 'Solve this equation to activate an Energy Shield (+250 pts)!',
        icon: ShieldCheck,
        accent: 'text-emerald-400',
      };
    case 'HEART':
      return {
        title: 'Math Bonus · Extra Life',
        subtitle: 'Solve this equation to earn +1 Extra Life (+250 pts)!',
        icon: Heart,
        accent: 'text-rose-400',
      };
  }
}

export function MathModal({
  phase,
  level,
  isBossStage,
  bossStageNumber: _bossStageNumber,
  math,
  onChoose,
  onSkip,
  onAcknowledge,
}: MathModalProps) {
  if (
    (phase !== 'MATH_RESCUE' && phase !== 'WAVE_VAULT' && phase !== 'LEVEL_GATE') ||
    !math.currentPrompt
  ) {
    return null;
  }

  const prompt = math.currentPrompt;
  const info = getRewardDescription(phase, level, isBossStage, math);
  const { nextLabel, actionVerb } = getNextStageLabel(level, isBossStage);
  const Icon = info.icon;
  const showHint = math.wrongAttemptsOnPrompt === 1 && !math.showExplanation;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050814]/88 backdrop-blur-md p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#11182E] border border-white/15 p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/5 border border-white/10">
              <Icon className={`h-6 w-6 ${info.accent}`} />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white leading-tight">
                {info.title}
              </h2>
              <p className="text-sm text-slate-300 mt-0.5">{info.subtitle}</p>
            </div>
          </div>
        </div>

        {/* Clean metadata row */}
        <div className="flex items-center justify-between text-xs text-slate-400 font-mono tabular-nums mb-5 pb-3 border-b border-white/10">
          <span>
            Math Tier {math.tier}
            {phase === 'MATH_RESCUE' ? ` · Solved ${math.solvedInChallenge} of ${math.requiredCount}` : ''}
          </span>
          {phase === 'LEVEL_GATE' && !math.showExplanation ? (
            <span>Attempt {Math.min(2, math.wrongAttemptsOnPrompt + 1)} of 2</span>
          ) : (
            <span>Streak {math.streak}</span>
          )}
        </div>

        {/* Equation Display */}
        <div className="rounded-xl bg-[#070B19] border border-white/10 py-6 px-4 text-center mb-5">
          <div className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white tabular-nums">
            {math.showExplanation
              ? prompt.expression.replace('?', String(prompt.correctAnswer))
              : prompt.expression}
          </div>

          {showHint && (
            <div className="mt-4 pt-3 border-t border-white/10 text-sm text-amber-300">
              <p>{prompt.hintText}</p>
              {prompt.hintGroups && prompt.hintGroups.op === '×' && prompt.hintGroups.groups <= 5 && (
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  {Array.from({ length: prompt.hintGroups.groups }).map((_, gIdx) => (
                    <div
                      key={gIdx}
                      className="flex items-center gap-1 rounded-md bg-white/5 px-2 py-1"
                    >
                      {Array.from({ length: prompt.hintGroups!.count }).map((__, dIdx) => (
                        <span
                          key={dIdx}
                          className="h-2 w-2 rounded-full bg-amber-300 inline-block"
                        />
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {math.showExplanation && (() => {
            const lines = prompt.explanationText
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean);
            return (
              <div className="mt-4 pt-4 border-t border-white/10 text-left space-y-2.5">
                <div className="text-xs font-mono tracking-wide text-emerald-300">
                  How to solve it
                </div>
                <div className="space-y-1.5 text-base leading-relaxed tabular-nums">
                  {lines.map((line, idx) => {
                    const isFinal = idx === lines.length - 1;
                    return (
                      <p
                        key={idx}
                        className={
                          isFinal
                            ? 'pt-1 font-semibold text-emerald-300'
                            : 'text-slate-100'
                        }
                      >
                        {line}
                      </p>
                    );
                  })}
                </div>
                {prompt.hintGroups && prompt.hintGroups.op === '×' && prompt.hintGroups.groups <= 5 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {Array.from({ length: prompt.hintGroups.groups }).map((_, gIdx) => (
                      <div
                        key={gIdx}
                        className="flex items-center gap-1.5 rounded-md bg-white/5 px-2.5 py-1.5"
                      >
                        {Array.from({ length: prompt.hintGroups!.count }).map((__, dIdx) => (
                          <span
                            key={dIdx}
                            className="h-2.5 w-2.5 rounded-full bg-emerald-300 inline-block"
                          />
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Either full explanation dismissal button OR 2x2 tactile choices */}
        {math.showExplanation ? (
          <button
            type="button"
            onClick={onAcknowledge}
            className="w-full min-h-[56px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 active:scale-[0.98] text-slate-950 font-display font-bold text-lg transition-all cursor-pointer"
          >
            <span>
              {phase === 'LEVEL_GATE'
                ? `Got It — ${actionVerb} ${nextLabel}`
                : 'Got It — Back to Battle'}
            </span>
            <ArrowRight className="h-5 w-5" />
          </button>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              {prompt.choices.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => onChoose(choice)}
                  className="min-h-[64px] rounded-xl bg-[#18223F] hover:bg-cyan-500/20 active:scale-[0.97] border border-white/15 hover:border-cyan-400/60 font-display text-2xl font-bold text-white tabular-nums transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
                >
                  {choice}
                </button>
              ))}
            </div>

            {phase !== 'LEVEL_GATE' && (
              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={onSkip}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{phase === 'MATH_RESCUE' ? 'End Mission' : 'Skip Bonus'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
