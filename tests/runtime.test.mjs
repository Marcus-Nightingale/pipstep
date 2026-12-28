import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {start, validate} from 'pipstep'
import sample from '../examples/example.json' with {type:'json'}
import schema from '../src/tour.schema.json' with {type:'json'}

const check = value => validate(value, {checkTargets:false})
test('standalone browser file matches the module', () => {
  execFileSync(process.execPath, ['scripts/build.mjs','--check'])
})
test('the documented JSON example matches the contract', () => {
  assert.deepEqual(check(sample), [])
  for (const step of sample) {
    assert.deepEqual(Object.keys(step).sort(), [...schema.items.required].sort())
    for (const [field, rule] of Object.entries(schema.items.properties)) {
      assert.equal(typeof step[field], rule.type)
      assert.match(step[field], new RegExp(rule.pattern))
    }
  }
})
test('generated mistakes have actionable diagnostics', () => {
  for (const value of [[], null, {}, [null], Array(1), [{...sample[0],title:' '}], [{...sample[0],target:42}]]) {
    assert.ok(check(value).length)
    assert.throws(()=>start(value), TypeError)
  }
  const issues = check([sample[0], {target:'#copy',title:'Copy',description:'Copy CSS'}])
  assert.match(issues[0], /Step 2.*description/)
  assert.match(issues[1], /Step 2.*text/)
})
test('module imports safely outside the browser', () => {
  assert.match(validate(sample)[0], /DOM unavailable/)
  assert.throws(()=>start(sample), /browser/)
})

test('overlay accepts booleans and opacity values in the closed interval 0 to 1', () => {
  for (const overlay of [false, true, 0, 0.65, 1]) assert.throws(()=>start(sample,{overlay}), /browser/)
  for (const overlay of ['false', null, NaN, Infinity, -1, 1.01]) assert.throws(()=>start(sample,{overlay}), /overlay must/)
})

test('invalid options fail before launch',()=>{
  for(const options of [{placement:'up'},{progressKey:''},{labels:{next:42}},{waitFor:-1},{onStep:'no'}]){
    assert.throws(()=>start(sample,options),TypeError)
  }
})
