import type { AdaptiveMathState, MathPrompt, PowerUpKind } from './types';

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createInitialMathState(): AdaptiveMathState {
  return {
    tier: 1,
    streak: 0,
    totalCorrect: 0,
    totalAttempts: 0,
    rescuesUsed: 0,
    bossRetries: 0,
    currentPrompt: null,
    requiredCount: 1,
    solvedInChallenge: 0,
    lastFeedback: 'NONE',
    wrongAttemptsOnPrompt: 0,
    showExplanation: false,
    rewardPending: 'REVIVE',
    isBossRescue: false,
  };
}

export function generateMathPrompt(tier: 1 | 2 | 3 | 4): MathPrompt {
  let a = 0;
  let b = 0;
  let op: '+' | '-' | '×' | '÷' = '+';
  let answer = 0;
  let hintText = '';
  let explanationText = '';
  let hintGroups: MathPrompt['hintGroups'];

  if (tier === 1) {
    op = Math.random() < 0.6 ? '+' : '-';
    if (op === '+') {
      a = randInt(1, 9);
      b = randInt(1, 9);
      answer = a + b;
      hintText = `Start at ${a} and count up ${b} more stars!`;
      const steps = Array.from({ length: b }, (_, idx) => a + idx + 1).join(', ');
      explanationText = [
        `Start at ${a} and count up ${b}:`,
        `${steps}`,
        `So ${a} + ${b} = ${answer}!`,
      ].join('\n');
      hintGroups = { count: a, groups: b, op: '+' };
    } else {
      a = randInt(4, 15);
      b = randInt(1, Math.min(a - 1, 9));
      answer = a - b;
      hintText = `Start with ${a} stars and take away ${b}.`;
      const steps = Array.from({ length: b }, (_, idx) => a - idx - 1).join(', ');
      explanationText = [
        `Start at ${a} and count back ${b}:`,
        `${steps}`,
        `Or think: ${b} + ${answer} = ${a}`,
        `So ${a} - ${b} = ${answer}!`,
      ].join('\n');
      hintGroups = { count: a, groups: b, op: '-' };
    }
  } else if (tier === 2) {
    op = Math.random() < 0.55 ? '+' : '-';
    if (op === '+') {
      a = randInt(6, 19);
      b = randInt(4, 15);
      answer = a + b;
      const tens = Math.floor(b / 10) * 10;
      const ones = b % 10;
      hintText = `Break ${b} into tens and ones, then add to ${a}.`;
      if (tens > 0) {
        const lines = [`Break ${b} into ${tens} + ${ones}.`, `First: ${a} + ${tens} = ${a + tens}`];
        if (ones > 0) {
          lines.push(`Then: ${a + tens} + ${ones} = ${answer}`);
        }
        lines.push(`So ${a} + ${b} = ${answer}!`);
        explanationText = lines.join('\n');
      } else if ((a % 10) + b > 10) {
        const toTen = 10 - (a % 10);
        const rest = b - toTen;
        explanationText = [
          `Make a ten first: split ${b} into ${toTen} + ${rest}.`,
          `First: ${a} + ${toTen} = ${a + toTen}`,
          `Then: ${a + toTen} + ${rest} = ${answer}`,
          `So ${a} + ${b} = ${answer}!`,
        ].join('\n');
      } else {
        const steps = Array.from({ length: b }, (_, idx) => a + idx + 1).join(', ');
        explanationText = [
          `Start at ${a} and count up ${b}:`,
          `${steps}`,
          `So ${a} + ${b} = ${answer}!`,
        ].join('\n');
      }
    } else {
      a = randInt(14, 30);
      b = randInt(4, Math.min(a - 2, 16));
      answer = a - b;
      const bTens = Math.floor(b / 10) * 10;
      const bOnes = b % 10;
      hintText = `Count back ${b} from ${a}, or ask: ${b} + ? = ${a}.`;
      if (bTens > 0) {
        const lines = [`Break ${b} into ${bTens} and ${bOnes}.`, `First: ${a} - ${bTens} = ${a - bTens}`];
        if (bOnes > 0) {
          lines.push(`Then: ${a - bTens} - ${bOnes} = ${answer}`);
        }
        lines.push(`So ${a} - ${b} = ${answer}!`);
        explanationText = lines.join('\n');
      } else {
        const steps = Array.from({ length: b }, (_, idx) => a - idx - 1).join(', ');
        explanationText = [
          `Start at ${a} and count back ${b}:`,
          `${steps}`,
          `Or think: ${b} + ${answer} = ${a}`,
          `So ${a} - ${b} = ${answer}!`,
        ].join('\n');
      }
    }
  } else if (tier === 3) {
    const roll = Math.random();
    if (roll < 0.6) {
      op = '×';
      a = randInt(2, 5);
      b = randInt(2, 9);
      answer = a * b;
      hintText = `${a} groups of ${b} stars—try skip counting by ${b}!`;
      const skips = Array.from({ length: a }, (_, idx) => (idx + 1) * b).join(', ');
      explanationText = [
        `${a} × ${b} means ${a} groups of ${b}.`,
        `Skip count by ${b}: ${skips}`,
        `So ${a} × ${b} = ${answer}!`,
      ].join('\n');
      hintGroups = { count: b, groups: a, op: '×' };
    } else if (roll < 0.85) {
      op = '÷';
      b = randInt(2, 5);
      answer = randInt(2, 9);
      a = b * answer;
      hintText = `Split ${a} stars equally into ${b} teams.`;
      explanationText = [
        `To solve ${a} ÷ ${b}, ask: ${b} × ? = ${a}`,
        `Since ${b} × ${answer} = ${a},`,
        `So ${a} ÷ ${b} = ${answer}!`,
      ].join('\n');
    } else {
      op = '+';
      a = randInt(18, 45);
      b = randInt(12, 35);
      answer = a + b;
      hintText = `Add the tens first, then the ones!`;
      const aTens = Math.floor(a / 10) * 10;
      const bTens = Math.floor(b / 10) * 10;
      const aOnes = a % 10;
      const bOnes = b % 10;
      const tensSum = aTens + bTens;
      const onesSum = aOnes + bOnes;
      explanationText = [
        `Add the tens, then the ones:`,
        `Tens: ${aTens} + ${bTens} = ${tensSum}`,
        `Ones: ${aOnes} + ${bOnes} = ${onesSum}`,
        `Total: ${tensSum} + ${onesSum} = ${answer}!`,
      ].join('\n');
    }
  } else {
    const roll = Math.random();
    if (roll < 0.55) {
      op = '×';
      a = randInt(4, 12);
      b = randInt(3, 12);
      answer = a * b;
      const half1 = Math.floor(b / 2);
      const half2 = Math.ceil(b / 2);
      hintText = `Think of ${a} × ${b} as (${a} × ${half1}) + (${a} × ${half2}).`;
      explanationText = [
        `Split ${b} into ${half1} + ${half2}:`,
        `${a} × ${half1} = ${a * half1}`,
        `${a} × ${half2} = ${a * half2}`,
        `Add them: ${a * half1} + ${a * half2} = ${answer}!`,
      ].join('\n');
    } else if (roll < 0.85) {
      op = '÷';
      b = randInt(3, 11);
      answer = randInt(3, 12);
      a = b * answer;
      hintText = `Ask yourself: ${b} × ? = ${a}.`;
      explanationText = [
        `Division is backwards multiplication:`,
        `Ask: ${b} × ? = ${a}`,
        `Since ${b} × ${answer} = ${a},`,
        `So ${a} ÷ ${b} = ${answer}!`,
      ].join('\n');
    } else {
      op = '-';
      a = randInt(45, 99);
      b = randInt(17, 44);
      answer = a - b;
      const bTens = Math.floor(b / 10) * 10;
      const bOnes = b % 10;
      hintText = `Subtract the tens (${bTens}), then the ones (${bOnes}).`;
      const lines = [
        `Subtract the tens, then the ones:`,
        `First: ${a} - ${bTens} = ${a - bTens}`,
      ];
      if (bOnes > 0) {
        lines.push(`Then: ${a - bTens} - ${bOnes} = ${answer}`);
      }
      lines.push(`So ${a} - ${b} = ${answer}!`);
      explanationText = lines.join('\n');
    }
  }

  const distractors = new Set<number>();
  const offsets = [-10, -4, -3, -2, -1, 1, 2, 3, 4, 5, 10];
  let guard = 0;
  while (distractors.size < 3 && guard < 40) {
    guard++;
    const delta = offsets[randInt(0, offsets.length - 1)];
    const candidate = answer + delta;
    if (candidate >= 0 && candidate !== answer) {
      distractors.add(candidate);
    }
  }
  while (distractors.size < 3) {
    distractors.add(answer + distractors.size + 1);
  }

  return {
    id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    expression: `${a} ${op} ${b} = ?`,
    correctAnswer: answer,
    choices: shuffle([answer, ...Array.from(distractors)]),
    tier,
    hintText,
    explanationText,
    hintGroups,
  };
}

export function startMathChallenge(
  math: AdaptiveMathState,
  opts: {
    requiredCount: number;
    rewardPending: PowerUpKind | 'REVIVE' | 'BOSS_RETRY';
    isBossRescue: boolean;
  },
): AdaptiveMathState {
  return {
    ...math,
    currentPrompt: generateMathPrompt(math.tier),
    requiredCount: opts.requiredCount,
    solvedInChallenge: 0,
    lastFeedback: 'NONE',
    wrongAttemptsOnPrompt: 0,
    showExplanation: false,
    rewardPending: opts.rewardPending,
    isBossRescue: opts.isBossRescue,
  };
}

export function evaluateMathAnswer(
  math: AdaptiveMathState,
  chosen: number,
): {
  nextMath: AdaptiveMathState;
  correct: boolean;
  challengeComplete: boolean;
} {
  if (!math.currentPrompt) {
    return { nextMath: math, correct: false, challengeComplete: false };
  }

  const correct = chosen === math.currentPrompt.correctAnswer;
  const totalAttempts = math.totalAttempts + 1;

  if (correct) {
    const newStreak = math.streak + 1;
    let nextTier = math.tier;
    if (newStreak >= 2 && math.wrongAttemptsOnPrompt === 0 && nextTier < 4) {
      nextTier = (nextTier + 1) as 1 | 2 | 3 | 4;
    }
    const solvedInChallenge = math.solvedInChallenge + 1;
    const challengeComplete = solvedInChallenge >= math.requiredCount;

    return {
      correct: true,
      challengeComplete,
      nextMath: {
        ...math,
        tier: nextTier,
        streak: newStreak >= 2 && nextTier !== math.tier ? 0 : newStreak,
        totalCorrect: math.totalCorrect + 1,
        totalAttempts,
        solvedInChallenge,
        lastFeedback: 'CORRECT',
        currentPrompt: challengeComplete ? null : generateMathPrompt(nextTier),
        wrongAttemptsOnPrompt: 0,
        showExplanation: false,
      },
    };
  }

  const nextTier = math.wrongAttemptsOnPrompt >= 1 && math.tier > 1
    ? ((math.tier - 1) as 1 | 2 | 3 | 4)
    : math.tier;

  return {
    correct: false,
    challengeComplete: false,
    nextMath: {
      ...math,
      tier: nextTier,
      streak: 0,
      totalAttempts,
      lastFeedback: 'WRONG',
      wrongAttemptsOnPrompt: math.wrongAttemptsOnPrompt + 1,
    },
  };
}
