import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomRate} from '../src/random.js'

// Independent exhaustive reference. Enumerate subsets instead of using a formula.
test('random selection without replacement matches every subset of up to 7 candidates',()=>{
  for(let n=0;n<=7;n++)for(let hits=0;hits<=n;hits++)for(let k=0;k<=n+1;k++){
    let den=0,num=0
    for(let mask=0;mask<2**n;mask++){
      if(mask.toString(2).replaceAll('0','').length!==Math.min(k,n))continue
      den++
      if(mask & ((1<<hits)-1)) num++
    }
    const actual=randomRate(n,hits,k)
    assert.ok(Math.abs(actual-num/den)<1e-12,JSON.stringify({n,hits,k,expected:num/den,actual}))
  }
})
