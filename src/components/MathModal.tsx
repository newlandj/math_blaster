import { ShieldCheck, Sparkles, Heart, Zap, ArrowRight } from 'lucide-react';
import type { AdaptiveMathState, GamePhase, PowerUpKind } from '../shared/types';

interface MathModalProps {
  phase: GamePhase;
  math: AdaptiveMathState;
  onChoose: (choice: number) => void;
  onSkip: () => void;
}

function getRewardDescription(reward: PowerUpKind | 'REVIVE' | 'BOSS_RETRY') {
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
        title: 'Wave Clear · Super Vault',
        subtitle: 'Solve this quick equation to unlock Triple Blaster!',
        icon: Sparkles,
        accent: 'text-cyan-400',
      };
    case 'RAPID':
      return {
        title: 'Wave Clear · Super Vault',
        subtitle: 'Solve this quick equation to unlock Rapid Fire!',
        icon: Zap,
        accent: 'text-amber-400',
      };
    case 'SHIELD':
      return {
        title: 'Wave Clear · Super Vault',
        subtitle: 'Solve this quick equation to unlock an Energy Shield!',
        icon: ShieldCheck,
        accent: 'text-emerald-400',
      };
    case 'HEART':
      return {
        title: 'Wave Clear · Super Vault',
        subtitle: 'Solve this quick equation to earn +1 Extra Life!',
        icon: Heart,
        accent: 'text-rose-400',
      };
  }
}

export function MathModal({ phase, math, onChoose, onSkip }: MathModalProps) {
  if ((phase !== 'MATH_RESCUE' && phase !== 'WAVE_VAULT') || !math.currentPrompt) {
    return null;
  }

  const prompt = math.currentPrompt;
  const info = getRewardDescription(math.rewardPending);
  const Icon = info.icon;
  const showHint = math.wrongAttemptsOnPrompt > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050814]/85 backdrop-blur-md p-4">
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

        {/* Clean metadata row (unboxed text, zero-pill discipline) */}
        <div className="flex items-center justify-between text-xs text-slate-400 font-mono tabular-nums mb-5 pb-3 border-b border-white/10">
          <span>
            Level {math.tier} · Solved {math.solvedInChallenge} of {math.requiredCount}
          </span>
          <span>Streak {math.streak}</span>
        </div>

        {/* Equation Display */}
        <div className="rounded-xl bg-[#070B19] border border-white/10 py-6 px-4 text-center mb-5">
          <div className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white tabular-nums">
            {prompt.expression}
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

          {math.lastFeedback === 'WRONG' && showHint && (
            <p className="mt-2 text-xs font-medium text-rose-300">
              Not quite—try another star answer!
            </p>
          )}
        </div>

        {/* 2x2 Tactile Choice Grid (iPad friendly, zero keyboard popup) */}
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

        {/* Optional Skip / End Action */}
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
      </div>
    </div>
  );
}
