import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decide, preferred } from './decision.mts'
const base = {kind:'now',correct:4,total:5,confidentError:false,assisted:false,stage:0}
const cases = [
  ['unter 50 Prozent',{correct:2},'simplify',1],
  ['50 Prozent',{total:4,correct:2},'switch_format',1],
  ['80 Prozent direkt',{},'transfer',1],
  ['sicherer Fehler hat Vorrang',{confidentError:true},'contrast',1],
  ['mit Hilfe',{assisted:true,confidentError:true},'retry_unaided',1],
  ['erste Wiederholung',{kind:'review'},'transfer',3],
  ['zweite Wiederholung',{kind:'review',stage:1},'transfer',7],
  ['Intervall begrenzt',{kind:'review',stage:2},'transfer',7],
  ['Rückstufung',{kind:'review',stage:2,correct:3},'switch_format',1]
]
for (const [name,patch,action,days] of cases) test(name,()=>{
  assert.deepEqual(decide({...base,...patch}),{action,afterDays:days,stage:[1,3,7].indexOf(days)})
})
test('ungültige Daten',()=>{for(const patch of [{total:0},{correct:6},{stage:3},{kind:'xyz'},{correct:5,confidentError:true}])
  assert.throws(()=>decide({...base,...patch}),RangeError)})
const series=(format,retained,n=3)=>Array.from({length:n},(_,i)=>({
  session:format+i,topic:'map',level:'A',format,retained,eligible:true
}))
const pick=(a,b)=>preferred([...a,...b],'map','A')
const text=series('text',.6)
test('erst zwei Messungen',()=>assert.equal(pick(text,series('diagram',1,2)),null))
test('Abstand zu klein',()=>assert.equal(pick(text,series('diagram',.74)),null))
test('Grenze 15 Prozentpunkte',()=>assert.equal(pick(text,series('diagram',.75)),'diagram'))
test('gleicher Mittelwert',()=>assert.equal(pick(text,series('diagram',.6)),null))
test('fremde oder ungeeignete Daten',()=>{for(const patch of [{level:'B'},{topic:'other'},{eligible:false}])
  assert.equal(pick(text,series('diagram',1).map(r=>({...r,...patch}))),null)})
test('doppelte Sitzung',()=>assert.throws(()=>pick(text,text),RangeError))
test('ungültiger Anteil',()=>assert.throws(()=>pick(text,series('diagram',2)),RangeError))
