// node test.mjs [dir] - checks the logic; with a dir, also writes a preview of every weather.
import assert from 'node:assert'
import { writeFileSync } from 'node:fs'
import { render, kindOf, esc, cut, ROUTINE } from './scene.mjs'

assert.deepEqual([0, 1, 2, 3, 45, 61, 82, 95, 99].map(kindOf), ['clear', 'clear', 'cloudy', 'overcast', 'fog', 'rain', 'rain', 'storm', 'storm'])
assert.equal(esc('<a & "b">\x1b'), '&#60;a &#38; &#34;b&#34;&#62;')
assert.equal(cut('🐈🐈🐈', 2), '🐈…')
// the cat never teleports far: each step starts near where the last one ended
ROUTINE.forEach((s, i) => { const n = ROUTINE[(i + 1) % ROUTINE.length]; assert(Math.abs((s[4] ?? s[2]) - n[2]) <= 10 && (s[5] ?? s[3]) === n[3], `gap after step ${i}`) })

const commits = [{ sha: 'abc1234', repo: 'demo', date: '2027-01-01T00:00:00Z', msg: '<script>alert(1)</script> & a long message that must be cut off' }]
for (const kind of ['clear', 'cloudy', 'overcast', 'fog', 'rain', 'storm']) for (const day of [true, false]) {
  const svg = render({ weather: { kind, day, temp: 20 }, commits, user: 'demo' })
  assert(!/<script|undefined|NaN/.test(svg), `${kind} ${day}`)
  if (process.argv[2]) writeFileSync(`${process.argv[2]}/${kind}-${day ? 'day' : 'night'}.svg`, svg)
}
assert(render({ weather: { kind: 'clear', day: true, temp: 1 }, commits: [], user: 'x' }).includes('no public commits'))
console.log('ok')
