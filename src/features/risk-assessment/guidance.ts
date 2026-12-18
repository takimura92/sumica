import type { analyzeClimate } from './climate';
import type { Task } from './maintenance';

type Care = { known: number; due: Task[] };

export function timingLabel(daysFromDue: number) {
  const days = Math.abs(daysFromDue);
  if (days < 1 / 24) return 'そろそろです';
  const duration = days < 1 ? Math.floor(days * 24) + '時間' : Math.floor(days) + '日';
  return daysFromDue < 0 ? `目安まであと${duration}` : `目安を${duration}超過`;
}

export function growthLabel(mpi: number) {
  return mpi > 1 ? '増加の予測' : mpi < 1 ? '減少の予測' : '横ばいの予測';
}

export function taskAdvice({ target, method }: Pick<Task, 'target' | 'method'>) {
  const name = target.name.replace(/^布団（掃除）$|^布団（乾燥）$/, '布団');
  switch (method) {
    case '掃除': return `今日は${name}を掃除しましょう。`;
    case 'まとめて掃除': return `今日は${name}をまとめて掃除しましょう。`;
    case '掃除機がけ':
      if (name === '床') return '今日は掃除機をかけましょう。';
      if (target.catalog === 'sofa' || target.catalog === 'cornerSofa' || name.includes('ソファ')) {
        return `今日は${name}を掃除しましょう。`;
      }
      return `今日は${name}に掃除機をかけましょう。`;
    case '乾燥': return `今日は${name}を干しましょう。`;
    case '拭き掃除': return `今日は${name}を拭きましょう。`;
    case '周りの点検': return `今日は${name.endsWith('周辺') ? name : name + 'の周り'}を掃除しましょう。`;
    case '洗濯': return `今日は${name}の洗濯を行いましょう。`;
    default: return `今日は${name}をお手入れしましょう。`;
  }
}

export function allergenAdvice({ known, due }: Care) {
  const chores = due.filter(task => task.activity === 'cleaning' || task.activity === 'washing');
  return chores.length ? careAdvice({ known, due: chores }) : null;
}

export function careAdvice({ known, due }: Care) {
  if (!known) return '掃除や洗濯を記録すると、次の目安がわかります。';
  const next = due[0];
  if (!next) return '今日は掃除を急ぐ必要はありません。';
  return taskAdvice(next);
}

export function miteAdvice({ df, mpi }: ReturnType<typeof analyzeClimate>) {
  const findings: { title: string; reason: string }[] = [];
  if (df === 'frequent' || df === 'suitable') {
    findings.push({
      title: 'コナヒョウヒダニ',
      reason: df === 'frequent'
        ? 'ダニが好む温度と湿度です。寝具に湿気がこもっていないか確認しましょう。'
        : 'ダニが暮らしやすい温度と湿度です。寝具の風通しをよくしましょう。',
    });
  }
  if (mpi !== null && mpi > 1) {
    findings.push({
      title: 'ヤケヒョウヒダニ',
      reason: '寝具の湿気に注意しましょう。この温度と湿度が21日間続くと、ダニが増える見込みです。',
    });
  }
  return findings;
}

export function climateAdvice(climate: ReturnType<typeof analyzeClimate>, checks: string, floor: string | null) {
  const findings = miteAdvice(climate);
  if (climate.mold.favorable) {
    findings.push({ title: 'カビ', reason: `カビが増えやすい温度と湿度です。除湿して、${checks}を確認しましょう。` });
  }
  if (climate.booklice.favorable) {
    const area = floor === '畳' || floor === 'カーペット' ? floor : '収納の中';
    findings.push({ title: 'チャタテムシ', reason: `${area}のほこりを取り、風通しをよくしましょう。` });
  }
  return findings;
}
