// node test.mjs [dir] - checks the logic; with a dir, also writes a preview of every weather.
import assert from 'node:assert'
import { writeFileSync } from 'node:fs'
import { render, kindOf, esc, cut, ROUTINE, presses, loopSeconds, pawAt, LEGS, HOLD, typing, traffic, bodyAt, drawBody, NAPS, PANES, PW } from './scene.mjs'

assert.deepEqual([0, 1, 2, 3, 45, 61, 82, 95, 99].map(kindOf), ['clear', 'clear', 'cloudy', 'overcast', 'fog', 'rain', 'rain', 'storm', 'storm'])
assert.equal(esc('<a & "b">\x1b'), '&#60;a &#38; &#34;b&#34;&#62;')
assert.equal(cut('🐈🐈🐈', 2), '🐈…')
// the cat never teleports far: each step starts near where the last one ended
ROUTINE.forEach((s, i) => { const n = ROUTINE[(i + 1) % ROUTINE.length]; assert(Math.abs((s[4] ?? s[2]) - n[2]) <= 10 && (s[5] ?? s[3]) === n[3], `gap after step ${i}`) })

// every nap follows a 2s yawn
for (const [clip, [yawn, asleep, wakes]] of Object.entries(NAPS)) {
  const t0 = ROUTINE.slice(0, ROUTINE.findIndex(r => r[0] === clip)).reduce((a, r) => a + r[1], 0)
  assert(asleep > yawn + 2 && wakes - asleep >= 15 && bodyAt(t0 + asleep).p.head[1] < 20, `${clip}: not asleep`)
}
// he moves like one animal: nothing jumps between frames, paws on the ground stay put, the tail never leaves the hips
const PARTS = ['hip', 'mid', 'chest', 'head'], PAWS = ['fl', 'fr', 'hl', 'hr']
for (let t = 0; t < loopSeconds(); t += .05) {
  const a = bodyAt(t + .001), b = bodyAt(t + .051)
  if (!a || a.name !== b?.name || a.x !== b.x) continue
  for (const k of PARTS) assert(Math.hypot(a.p[k][0] - b.p[k][0], a.p[k][1] - b.p[k][1]) < (a.p.air ? 16 : 6), `${k} jumps at ${t.toFixed(2)}s (${a.name})`)
  if (!a.p.air) for (const k of PAWS) if (Math.abs(a.p[k][0] - b.p[k][0]) > 2.5) assert(a.p[k][1] > 3.05 || b.p[k][1] > 3.05, `${k} slides at ${t.toFixed(2)}s (${a.name})`)
  const [root, base] = a.tail; assert(Math.hypot(root[0] - a.p.hip[0], root[1] - a.p.hip[1]) < a.p.hip[2], `tail loose at ${t.toFixed(2)}s`)
  a.tail.slice(1).forEach((q, i, all) => i && assert(Math.hypot(q[0] - all[i - 1][0], q[1] - all[i - 1][1]) < 10.6, 'tail breaks'))
}
// his head keeps its shape: one drawing per angle, or the ears twitch
{ const heads = {}
  for (let t = 0; t < loopSeconds(); t += .1) { const b = bodyAt(t + .001); if (!b) continue
    const art = drawBody(b.p).find(l => l[0] === 2)[1].replace(/<g class="bow".*?<\/g>/gs, '').replace(/translate\(.*?\)/, '')
    const angle = Math.round(b.p.look / 30) * 30; assert.equal(heads[angle] ??= art, art, `head changes shape at ${t.toFixed(1)}s`) } }
// breathing moves his body, never his head
for (let t = 2; t < 5; t += .1) assert.equal(drawBody(bodyAt(t).p).find(l => l[0] === 2)[1], drawBody(bodyAt(2).p).find(l => l[0] === 2)[1], 'head moves while he lies still')
{ let steps = 0, last; for (let t = 1; t < 21; t += .1) { const art = drawBody(bodyAt(t).p).find(l => l[0] === 1)[1]; if (last && art !== last) steps++; last = art } assert(steps <= 10, `body shimmers: ${steps} changes in 20s`) }
// by the window he sits in front of glass, not a post
{ const [, , x] = ROUTINE.find(r => r[0] === 'sillLife'); assert(PANES.some(p => x > p + 60 && x < p + PW - 60), 'sits in front of a window post') }

// paws and keys share one clock: the loop must be a whole number of 0.8s strides
assert(Math.abs(loopSeconds() - Math.round(loopSeconds())) < 1e-6, 'loop is not a whole number of steps')
// every key goes down on the tick a paw lands, not before, and the paw stays planted until it lets go
let n = 0
for (const [key, times] of Object.entries(presses())) for (const t of times) {
  const leg = LEGS.find(l => pawAt(l, t)?.down && !pawAt(l, t - .05)?.down)
  assert(leg, `${key} pressed at ${t}s with no paw landing`)
  for (let d = 0; d < HOLD - .01; d += .05) { const p = pawAt(leg, t + d); assert(!p || p.down && Math.abs(p.x - pawAt(leg, t).x) < 2.5, `paw slides off ${key}`) }
  n++
}
assert(n > 15, 'cat misses the keyboard')
const walkAt = ROUTINE.slice(0, ROUTINE.findIndex(r => r[0] === 'walk')).reduce((a, r) => a + r[1], 0), walkEnd = walkAt + 8.8
// real walk: two or three paws always on the ground, and a planted paw does not skate
for (let t = walkAt; t < walkEnd; t += .05) { const d = LEGS.filter(l => pawAt(l, t + .001)?.down).length; assert(d === 2 || d === 3, `${d} paws down at ${t}`) }
for (const l of LEGS) for (let t = walkAt; t < walkEnd - .05; t += .05) { const a = pawAt(l, t + .001), b = pawAt(l, t + .051); if (a?.down && b?.down) assert(Math.abs(a.x - b.x) < .1, `paw skates ${Math.abs(a.x - b.x)}px`) }
const m = typing()
assert(m.typed.length > n && m.typed.length <= 40 * 7 && m.start < m.crash && m.clear < loopSeconds(), 'typing does not fit')

// traffic: one lap fits in a light cycle, nobody drives through another car or stays put for good
for (const cars of Object.values(traffic())) cars.forEach((car, i) => {
  const last = car.track.at(-1)
  assert(car.done && last[0] - car.born < 24, 'car outlives its loop')
  const next = cars[i + 1]
  next?.track.forEach(([t, d]) => { const me = car.track.find(q => Math.abs(q[0] - t) < 1e-6); if (me) assert(Math.abs(me[1] - d) > 3, 'cars overlap') })
})

const commits = [{ sha: 'abc1234', repo: 'demo', date: '2027-01-01T00:00:00Z', msg: '<script>alert(1)</script> & a long message that must be cut off' }]
for (const kind of ['clear', 'cloudy', 'overcast', 'fog', 'rain', 'storm']) for (const day of [true, false]) {
  const svg = render({ weather: { kind, day, temp: 20 }, commits, user: 'demo' })
  assert(!/<script|undefined|NaN/.test(svg), `${kind} ${day}`)
  if (process.argv[2]) writeFileSync(`${process.argv[2]}/${kind}-${day ? 'day' : 'night'}.svg`, svg)
}
assert(render({ weather: { kind: 'clear', day: true, temp: 1 }, commits: [], user: 'x' }).includes('no public commits'))
console.log('ok')
