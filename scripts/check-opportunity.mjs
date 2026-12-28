// Run with Node 22+ using node --experimental-strip-types scripts/check-opportunity.mjs
import assert from "node:assert/strict";
import {opportunity,checkOffer} from "../lib/opportunity.ts";

const sales = [0,100,50,100].flatMap((revenue_paise,i) =>
  [6,13].map(start=>({day:"2026-12-"+String(start+i).padStart(2,"0"),revenue_paise})));
const find = (range,rows=sales) => opportunity(rows,"2026-12-17",range,["Sunday"]);
assert.equal(find(7),null);
assert.deepEqual(find(30),{quietWeekday:"Tuesday",quietAvg:50,count:2,otherAvg:100,gap:50,target:"2026-12-22"});
assert.equal(find(90,sales.map(row=>({...row,revenue_paise:1}))),null);
assert.equal(find(30,sales.slice(0,4)),null);
assert.deepEqual(checkOffer(20000,9000,10,50000,10),{sale:18000,margin:9000,recovery:70000,extra:8});
assert.equal(checkOffer(20000,9000,55,0,10).extra,null);
assert.equal(checkOffer(20000,9000,100,0,0).extra,null);
assert.equal(checkOffer(20000,9000,0,0,0).extra,0);
assert.equal(checkOffer(20000,9000,101,0,0),null);
assert.equal(checkOffer(20000,NaN,10,0,0),null);
console.log("Weekday, tie, closure, sample size and margin tests passed.");
