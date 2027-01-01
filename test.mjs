// node test.mjs [dir] - checks the logic; with a dir, also writes a preview of every weather.
import assert from 'node:assert'
import { writeFileSync } from 'node:fs'
import { render, kindOf, esc, cut, ROUTINE, presses, loopSeconds, pawAt, LEGS, HOLD, typing, traffic, bodyAt, drawBody, NAPS, PANES, PW, VISIT, startOf, walkerAt, DUCKS, leap, cat } from './scene.mjs'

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
for (const mood of ['', 'sunny']) for (let t = 0; t < loopSeconds(); t += .05) {
  const a = bodyAt(t + .001, mood), b = bodyAt(t + .051, mood)
  if (!a || a.name !== b?.name || a.x !== b.x) continue
  for (const k of PARTS) assert(Math.hypot(a.p[k][0] - b.p[k][0], a.p[k][1] - b.p[k][1]) < (a.p.air ? 16 : 6), `${k} jumps at ${t.toFixed(2)}s (${a.name})`)
  if (!a.p.air) for (const k of PAWS) if (Math.abs(a.p[k][0] - b.p[k][0]) > 2.5) assert(a.p[k][1] > 3.05 || b.p[k][1] > 3.05, `${k} slides at ${t.toFixed(2)}s (${a.name})`)
  if (['deskLand', 'deskTurn', 'sillLand', 'sillTurn'].includes(a.name)) for (const k of PAWS) if (Math.abs((a.p['y' + k] ?? 0) - (b.p['y' + k] ?? 0)) > 3) assert(a.p[k][1] > 3.05 || b.p[k][1] > 3.05, `${k} swivels on the ground at ${t.toFixed(2)}s`)
  const [root, base] = a.tail; assert(Math.hypot(root[0] - a.p.hip[0], root[1] - a.p.hip[1]) < a.p.hip[2], `tail loose at ${t.toFixed(2)}s`)
  a.tail.slice(1).forEach((q, i, all) => i && assert(Math.hypot(q[0] - all[i - 1][0], q[1] - all[i - 1][1]) < 10.6, 'tail breaks'))
}
// his head keeps its shape: one drawing per angle, or the ears twitch
{ const heads = {}
  for (let t = 0; t < loopSeconds(); t += .1) { const b = bodyAt(t + .001); if (!b) continue
    const art = drawBody(b.p).find(l => l[0] === 2)[1].replace(/<g class="bow".*?<\/g>/gs, '').replace(/translate\(.*?\)/, '')
    const angle = Math.round(b.p.look / 30) * 30; assert.equal(heads[angle] ??= art, art, `head changes shape at ${t.toFixed(1)}s`) } }
// his head never turns further than his neck allows while his chest is turning
for (let t = 0; t < loopSeconds(); t += .05) { const b = bodyAt(t + .001); if (b && ['deskLand', 'deskTurn', 'sillLand', 'sillTurn'].includes(b.name) && Math.abs((bodyAt(t + .051)?.p.front ?? b.p.front) - b.p.front) > 2) assert(Math.abs(b.p.look - b.p.front) <= 45, `${b.name}: head ${Math.round(b.p.look - b.p.front)} degrees from his chest at ${t.toFixed(2)}s`) }
// breathing moves his body, never his head
for (let t = 2; t < 5; t += .1) assert.equal(drawBody(bodyAt(t).p).find(l => l[0] === 2)[1], drawBody(bodyAt(2).p).find(l => l[0] === 2)[1], 'head moves while he lies still')
{ let steps = 0, last; for (let t = 1; t < 21; t += .1) { const art = drawBody(bodyAt(t).p).find(l => l[0] === 1)[1]; if (last && art !== last) steps++; last = art } assert(steps <= 10, `body shimmers: ${steps} changes in 20s`) }
// the butterfly has his nose to itself: he is sitting in profile the whole time it is there
for (let d = VISIT.land; d < VISIT.off; d += .1) { const { name, p } = bodyAt(startOf(VISIT.clip) + d + .05, 'sunny'); assert(name === VISIT.clip && Math.round(p.look / 30) === 3, 'butterfly lands on thin air') }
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

const allCars = Object.values(traffic()).flat()
// the ducks cross only while the light is red, with no car on the crossing: in from the sea, later back out to it
for (const [name, f] of Object.entries(DUCKS)) {
  let crossed = 0; const [t0, t1] = [f.clock[0][0], f.clock.at(-1)[0]]
  for (let t = t0; t < t1; t += .05) for (let i = 0; i < f.count; i++) {
    const [x] = walkerAt(f, i, t), light = t % 24; if (x < 396 || x > 445) continue
    crossed++; assert(light > 12.5 && light < 24, `${name} ${i} on the road at ${t.toFixed(1)}s, light not red`)
    for (const car of allCars) for (const [ct, d] of car.track) if (Math.abs(ct % 24 - light) < .026) assert(d < 3.3 || d > 7, `car at ${d.toFixed(1)} meets ${name} ${i} at ${t.toFixed(1)}s`)
  }
  const ends = [t0, t1].map(t => Array.from({ length: f.count }, (_, i) => walkerAt(f, i, t)[0]))
  if (name === 'leave') ends.reverse()
  assert(crossed > 100 && ends[0].every(x => x <= 110) && ends[1].every(x => x >= 489), `${name}: must run between the edge of the window and behind the buildings`)
}
{ const svg = render({ weather: { kind: 'clear', day: true, temp: 1 }, commits: [], user: 'x' }); assert(svg.indexOf('class="ct0"') < svg.indexOf('class="ma0"') && svg.indexOf('class="ma0"') < svg.indexOf('class="ca0"'), 'ducks pass in front of the far cars and behind the near ones') }
assert(DUCKS.leave.clock[0][0] - DUCKS.arrive.clock.at(-1)[0] > 15, 'the ducks stay in the city for a while')
// he is a cat, not a rubber band: in every jump his back keeps its length, his neck too, and he comes down onto his landing spot
{ let t0 = 0; for (const r of ROUTINE) { if (r[0] === 'jump') {
  for (let d = .015; d < r[1]; d += .03) { const { p } = bodyAt(t0 + d), back = Math.hypot(p.chest[0] - p.hip[0], p.chest[1] - p.hip[1]), neck = Math.hypot(p.head[0] - p.chest[0], p.head[1] - p.chest[1]); assert(back > 41 && back < 49 && neck > 21 && neck < 29, `back ${back.toFixed(0)}, neck ${neck.toFixed(0)} at ${(t0 + d).toFixed(2)}s`) }
  assert(leap(r, .97)[1] < r[5], 'must land from above') } t0 += r[1] } }
// he always walks in front of the lamp, whichever layer he is on
{ const svg = render({ weather: { kind: 'clear', day: false, temp: 1 }, commits: [], user: 'x' }); assert(svg.indexOf('M62 558L44 494') > 0 && svg.indexOf('translate(96 434)') < svg.indexOf('<g class="cat">'), 'the lamp must be drawn before the cat') }
// jumping up from behind the monitor, his head is always clear of it
{ const i = ROUTINE.findIndex((r, i) => r[0] === 'jump' && ROUTINE[i - 1][0] === 'peek'), t0 = ROUTINE.slice(0, i).reduce((a, r) => a + r[1], 0)
  for (let d = .015; d < .9; d += .03) { const { p } = bodyAt(t0 + d), [x, y] = leap(ROUTINE[i], d / .9); assert(x + p.head[0] > 598 || y - p.head[1] < 318, `head behind the monitor ${d.toFixed(2)}s into the jump`) } }

const commits = [{ sha: 'abc1234', repo: 'demo', date: '2027-01-01T00:00:00Z', msg: '<script>alert(1)</script> & a long message that must be cut off' }]
for (const kind of ['clear', 'cloudy', 'overcast', 'fog', 'rain', 'storm']) for (const day of [true, false]) {
  const svg = render({ weather: { kind, day, temp: 20 }, commits, user: 'demo' })
  assert(svg.split('<style>').length === 2 && svg.includes('<g id="scene" display="none">') && /#scene\{display:inline\}<\/style><\/svg>\s*$/.test(svg), 'all styles must come last, in one block, so every animation starts together')
  assert(!/<script|undefined|NaN/.test(svg), `${kind} ${day}`)
  assert.equal(svg.includes('achoo'), kind === 'clear' && day, 'butterfly only when sunny')
  if (process.argv[2]) writeFileSync(`${process.argv[2]}/${kind}-${day ? 'day' : 'night'}.svg`, svg)
}
// nothing of him ever blinks out: at every instant of the loop exactly one drawing is on, and every drawing is a whole cat
for (const mood of ['', 'sunny', 'wet']) {
  const { css, svg, behind } = cat(mood), total = loopSeconds(), on = {}, marks = []
  for (const [, d, body] of css.matchAll(/@keyframes (d\d+)\{((?:[\d.]+%\{[^}]*\})+)\}/g)) { const k = [...body.matchAll(/([\d.]+)%\{visibility:(\w+)/g)]; on[d] = k.flatMap((q, i) => q[2] === 'visible' ? [[q[1] / 100 * total, k[i + 1] ? k[i + 1][1] / 100 * total : total]] : []) }
  for (const g of (svg + behind).split('<g class="d').slice(1)) { assert(g.split('<use').length >= 4, 'a drawing lacks a part of him'); for (const [a, b] of on['d' + g.match(/^\d+/)[0]]) marks.push([a, b]) }
  marks.sort((x, y) => x[0] - y[0]); assert(marks[0][0] === 0 && Math.abs(marks.at(-1)[1] - total) < 1e-3)
  marks.slice(1).forEach(([a], i) => assert(Math.abs(a - marks[i][1]) < 1e-3, `${a > marks[i][1] ? 'no cat' : 'two cats'} at ${a.toFixed(2)}s ${mood}`))
  assert(!/opacity:[01]/.test(css), 'the cat fades: that makes layers')
}
assert(render({ weather: { kind: 'clear', day: true, temp: 1 }, commits: [], user: 'x' }).includes('no public commits'))
console.log('ok')
