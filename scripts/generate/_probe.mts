import { choosePrices, winners } from "./common.mts";
const { seed, table } = choosePrices();
const w = winners(table);
console.log(seed, JSON.stringify(w));
const c: any = {}; Object.values(w).forEach(x => c[x] = (c[x]||0)+1); console.log(c);
console.log(table.northstar, table.zenith.L08);
