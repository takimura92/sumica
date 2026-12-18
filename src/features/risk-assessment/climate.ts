type Reading = { temperature: number | null; humidity: number | null };
type Climate = { temperature: number; humidity: number } | null;

export function indoorClimate(reading: Reading | null): Climate {
  const x = reading?.temperature;
  const y = reading?.humidity;
  return x != null && Number.isFinite(x) && y != null && y >= 0 && y <= 100
    ? { temperature: x, humidity: y } : null;
}

// 橋本ら (1993) 国内住宅の観測。生存限界ではない。
export function analyzeDf(climate: Climate): 'frequent' | 'suitable' | 'outside' | null {
  if (!climate) return null;
  const { temperature: x, humidity: y } = climate;
  if (x < 22.5 || x > 32.5 || y <= 45) return 'outside';
  return y >= 60 && y <= 70 ? 'frequent' : 'suitable';
}

// Crowther et al. (2006), Eq. 5. 21日一定。計算範囲はsumicaの制限。
export function calculateMpi(climate: Climate) {
  if (!climate) return null;
  const { temperature: x, humidity: y } = climate;
  if (x < 20 || x > 30 || y < 50 || y > 85) return null;
  const z = 23.397246782 - 0.22105777989*y - 0.0024426126335*y*y
    - 1.9681192296*x + 0.027180575622*x*y + 0.00018004352184*x*y*y
    + 0.030361144355*x*x - 0.00038851175984*x*x*y - 0.0000041260780086*x*x*y*y;
  return Math.exp(z) / 100;
}

// 北九州市「カビ」。室内の測定値から局所的な結露やカビの有無は判断しない。
export function analyzeMold(climate: Climate, spotsReported = false) {
  return {
    spotsReported,
    favorable: climate && climate.temperature >= 20 && climate.temperature <= 30 && climate.humidity >= 80,
  };
}

// 武廣ら (2020) 75%での発育実験を参考に、sumicaが幅を設定。
export function analyzeBooklice(climate: Climate, mold: ReturnType<typeof analyzeMold>) {
  return {
    checkSpots: mold.spotsReported,
    favorable: climate && climate.temperature >= 25 && climate.temperature <= 30
      && climate.humidity >= 70 && climate.humidity <= 80,
  };
}

export function analyzeClimate(indoor: Reading | null, spotsReported = false) {
  const climate = indoorClimate(indoor);
  const df = analyzeDf(climate);
  const mpi = calculateMpi(climate);
  const mold = analyzeMold(climate, spotsReported);
  const booklice = analyzeBooklice(climate, mold);
  const reasons: string[] = [];
  if (df === 'frequent' || df === 'suitable') reasons.push('コナヒョウヒダニが暮らしやすい');
  if (mpi !== null && mpi > 1) reasons.push('ヤケヒョウヒダニが増えやすい');
  if (mold.favorable) reasons.push('カビが増えやすい');
  if (booklice.favorable) reasons.push('チャタテムシが育ちやすい');
  return { df, mpi, mold, booklice, reasons, favorable: reasons.length > 0 };
}
