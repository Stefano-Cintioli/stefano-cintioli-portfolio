export const W = 600;
export const H = 180;
export const maxGrowth = 2000;
export const ticks = [0, 1000, 2000];
export const x = (month: number) => month / 11 * W;
export const y = (value: number) => H * (1 - value / maxGrowth);

export function growthLine(values: readonly number[]) {
  return values.map((value, index) =>
    `${index ? 'L' : 'M'}${x(index).toFixed(2)},${y(value).toFixed(2)}`
  ).join(' ');
}
