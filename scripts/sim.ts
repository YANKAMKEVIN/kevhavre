import { Bot } from '../src/core/bot';
import { newGame, step } from '../src/core/sim';
import type { MapId } from '../src/core/state';

const seed = Number(process.argv[2] ?? 42);
const map = (process.argv[3] ?? 'delta') as MapId;
const years = Number(process.argv[4] ?? 40);
const w = newGame({ seed, mapId: map, difficulty: 'normal', cityName: 'Test' });
const bot = new Bot(w);
const t0 = Date.now();
for (let d = 0; d < years * 360; d++) {
  if (d % 4 === 0) bot.think();
  step(w);
  if (w.s.day % 360 === 0) {
    const s = w.stats;
    console.log(`hp ${(w.stats.homePollution*100).toFixed(0)} an ${w.s.day / 360} ch${w.s.chapter} pop ${s.pop} ƒ${Math.round(w.s.money)} (+${w.s.lastIncome}/-${w.s.lastExpenses}) heur ${s.happy} dem ${w.demand.res.toFixed(2)}/${w.demand.com.toFixed(2)}/${w.demand.ind.toFixed(2)} pow ${s.powerSupply}/${s.powerDemand} eau ${s.waterSupply}/${s.waterDemand} poll ${(s.avgPollution*100).toFixed(0)} chom ${(s.unemployment*100).toFixed(0)} bat ${w.s.buildings.length} tax ${w.s.taxes.res}`);
  }
  if (w.s.victory) { console.log(`VICTOIRE jour ${w.s.day} (an ${(w.s.day/360).toFixed(1)}) pop ${w.stats.pop}`); break; }
}
console.log(`${Date.now() - t0} ms`);
