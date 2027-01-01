// Draws scene.svg: Tel Aviv weather in the window, recent commits on the screen, a black cat roaming.
// Run: GITHUB_TOKEN=... node scene.mjs <github-user>
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const W = 840, H = 662

// ---------- data ----------
async function getJson(url, headers = {}) {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(20000) })
  if (!r.ok) throw new Error(`${r.status} from ${new URL(url).host}`)
  return r.json()
}

// WMO weather codes -> scene. ponytail: snow is drawn as rain, it's Tel Aviv.
export const kindOf = c =>
  c >= 95 ? 'storm' : c >= 51 ? 'rain' : c >= 45 ? 'fog' : c === 3 ? 'overcast' : c === 2 ? 'cloudy' : 'clear'

async function getWeather() {
  const { current: c } = await getJson('https://api.open-meteo.com/v1/forecast?latitude=32.08&longitude=34.78&current=temperature_2m,weather_code,is_day')
  return { kind: kindOf(c.weather_code), day: c.is_day === 1, temp: Math.round(c.temperature_2m) }
}

// Search only covers default branches. is:public keeps private commit messages off a public page.
async function getCommits(user, token) {
  const q = encodeURIComponent(`author:${user} is:public merge:false`)
  const { items } = await getJson(`https://api.github.com/search/commits?q=${q}&sort=author-date&order=desc&per_page=12`,
    { accept: 'application/vnd.github+json', 'user-agent': 'desk-scene', ...(token && { authorization: `Bearer ${token}` }) })
  return items.map(i => ({ sha: i.sha.slice(0, 7), repo: i.repository.name, date: i.commit.author.date, msg: i.commit.message.split('\n')[0] }))
}

// ---------- helpers ----------
export const esc = s => String(s).replace(/[\x00-\x08\x0b-\x1f]/g, '').replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
export const cut = (s, n) => { const a = [...s]; return a.length > n ? a.slice(0, n - 1).join('') + '…' : s }
// Seeded, so an unchanged forecast gives an identical file and no pointless commit.
const seeded = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')

// ---------- window ----------
const SKY = {
  clear:    [['#3f9fdc', '#d3f0fa'], ['#0a1238', '#3f4588']],
  cloudy:   [['#64aeda', '#dcedf4'], ['#111a42', '#434b80']],
  overcast: [['#8ba3b3', '#d3dce0'], ['#1b2140', '#454c69']],
  fog:      [['#aebabf', '#e0e4e3'], ['#2a3046', '#5d647a']],
  rain:     [['#5f7687', '#a9b8c1'], ['#131930', '#35405c']],
  storm:    [['#3d4659', '#7b8696'], ['#0b0e1d', '#2c3050']],
}

// ---------- traffic: simulated once, played back as CSS ----------
// d = distance up the road; on screen everything scales by 1 / (1 + d/10) towards the vanishing point.
const CYCLE = 24, GREEN = 11, YELLOW = 1.5, GAP = 3.6, FARAWAY = 80, NEARBY = -2.5
const LANES = {
  away: { from: NEARBY, to: FARAWAY, stop: 2, dir: 1, dx: 120, spawn: [1, 5.5, 13, 16.5], paint: ['#d9534a', '#f4f4f4', '#f0b63c', '#4f9f74'] },
  toward: { from: FARAWAY, to: NEARBY, stop: 7.5, dir: -1, dx: 86, spawn: [0, 3, 6.5, 12], paint: ['#3d6fb4', '#f4f4f4', '#c9564a', '#4b4f5c'] },
}
export function traffic() {
  const dt = .05, go = t => t % CYCLE < GREEN, lanes = {}
  for (const [name, L] of Object.entries(LANES)) {
    const cars = [0, 1, 2].flatMap(c => L.spawn.map((s, i) => ({ born: c * CYCLE + s, i, c, track: [], v: 9, p: 0 }))), end = Math.abs(L.to - L.from), line = Math.abs(L.stop - L.from)
    for (let n = 0; n * dt < CYCLE * 4; n++) {
      const t = n * dt
      cars.forEach((car, k) => {
        if (t < car.born - 1e-9 || car.done) return
        const lead = cars[k - 1], room = Math.min(lead && !lead.done ? lead.p - GAP - car.p : 1e9, !go(t) && car.p <= line ? line - car.p : 1e9)
        // never faster than it can still brake for whatever is ahead
        car.v = Math.max(0, Math.min(9, car.v + 5 * dt, Math.sqrt(2 * 14 * Math.max(0, room - .02))))
        car.track.push([t, L.from + L.dir * car.p]); car.p += Math.min(car.v * dt, Math.max(0, room)); if (car.p >= end) car.done = true
      })
    }
    lanes[name] = cars.filter(c => c.c === 1) // the settled, repeating cycle
  }
  return lanes
}
function road(day) {
  const size = d => 1 / (1 + d / 10), at = (dx, s) => `${(352 + dx * s).toFixed(1)} ${(178 + 73 * s).toFixed(1)}`
  const quad = (a, b, s, e) => `M${at(a, s)}L${at(b, s)}L${at(b, e)}L${at(a, e)}z`
  let css = '', near = '', svg = `<path d="${quad(68, 138, .05, 1.2)}" fill="${day ? '#70777d' : '#1c2140'}"/><path d="M${at(68, .05)}L${at(68, 1.2)}M${at(138, .05)}L${at(138, 1.2)}" stroke="${day ? '#e9e4d6' : '#5a5f86'}" stroke-width="1.500"/>`
  // centre dashes shrink with distance, zebra crossing between the two stop lines
  svg += `<path d="${[0, 1, 2, 11, 14, 18, 24, 32, 44].map(d => quad(101.5, 104.5, size(d + .5), size(d))).join('')}${times(8, i => quad(71 + i * 8.5, 75.500 + i * 8.5, .62, .71))}" fill="#fff" opacity="${day ? .9 : .5}"/>`
  for (const [name, cars] of Object.entries(traffic())) {
    const { dx, paint } = LANES[name], tail = name === 'away'
    const drawn = cars.map((car, n) => {
      // position and size are both linear in s, so only the bends of s(t) need keyframes
      const pts = car.track.map(([t, d]) => [t - car.born, size(d)]), keep = new Set([0, pts.length - 1])
      const split = (a, b) => { let worst = .006, at = 0; for (let i = a + 1; i < b; i++) { const e = Math.abs(pts[i][1] - pts[a][1] - (pts[b][1] - pts[a][1]) * (i - a) / (b - a)); if (e > worst) { worst = e; at = i } } if (at) { keep.add(at); split(a, at); split(at, b) } }
      split(0, pts.length - 1)
      const id = `${tail ? 'ca' : 'ct'}${n}`, pose = s => `transform:translate(${at(dx, s).replace(' ', 'px,')}px) scale(${(s * 1.7).toFixed(3)})`, last = pts.at(-1)
      css += `@keyframes ${id}{${[...keep].sort((a, b) => a - b).map(i => `${(pts[i][0] / CYCLE * 100).toFixed(2)}%{opacity:1;${pose(pts[i][1])}}`).join('')}${(last[0] / CYCLE * 100 + .01).toFixed(2)}%,100%{opacity:0;${pose(last[1])}}}.${id}{opacity:0;animation:${id} ${CYCLE}s linear -${(CYCLE - car.born % CYCLE) % CYCLE}s infinite}`
      const lamp = tail ? '#ff4038' : '#fff3c4', body = day ? paint[n] : '#3a4270'
      return `<g class="${id}"><ellipse rx="8" ry="1.500" fill="#000" opacity=".3"/><path d="M-6.500-1h2.800v1.500h-2.800zM3.700-1h2.800v1.500h-2.800z" fill="#15171d"/><path d="M-7-1V-4.500Q-7-6-5.300-6.300L-4-10.300Q-3.600-11-2.800-11H2.800Q3.600-11 4-10.300L5.300-6.300Q7-6 7-4.500V-1z" fill="${body}"/><path d="M-4.300-6.500L-3.200-10H3.200L4.300-6.500z" fill="${day ? '#2c3e50' : '#11152b'}"/>${day ? '' : `<circle cx="-5" cy="-4" r="3" fill="${lamp}" opacity=".3"/><circle cx="5" cy="-4" r="3" fill="${lamp}" opacity=".3"/>`}<path d="M-6.300-5h2.400v1.800h-2.400zM3.900-5h2.400v1.800h-2.400z" fill="${lamp}"/></g>`
    })
    if (tail) near = drawn.join('') // these wait on our side of the crossing, so the ducks pass behind them
    else svg += drawn.reverse().join('') // nearest car on top
  }
  const pc = t => (t / CYCLE * 100).toFixed(2), lit = (id, a, b) => { css += `@keyframes ${id}{0%{opacity:${a ? 0 : 1}}${a ? `${pc(a)}%{opacity:1}` : ''}${b < CYCLE ? `${pc(b)}%{opacity:0}` : ''}100%{opacity:${b < CYCLE ? 0 : 1}}}.${id}{opacity:0;animation:${id} ${CYCLE}s step-end infinite}` }
  lit('lg', 0, GREEN); lit('ly', GREEN, GREEN + YELLOW); lit('lr', GREEN + YELLOW, CYCLE)
  const signal = `<g transform="translate(${at(148, .68).replace(' ', ',')}) scale(1.25)"><path d="M0 0V-20" stroke="#23262e" stroke-width="2"/><rect x="-4" y="-38" width="8" height="21" rx="2" fill="#23262e" stroke="${day ? '#fff' : '#6c7299'}" stroke-width=".600"/>${[['lr', -34, '#ff3b30'], ['ly', -27.5, '#ffc531'], ['lg', -21, '#35e06f']].map(([c, y, f]) => `<circle cy="${y}" r="2.300" fill="#4a4e59"/><g class="${c}"><circle cy="${y}" r="5" fill="${f}" opacity=".35"/><circle cy="${y}" r="2.500" fill="${f}"/></g>`).join('')}</g>`
  return [`<style>${css}</style>${svg}`, near, signal]
}

// ---------- a duck family: they swim in, cross to the city on red, and come back on a later red. Once every 7 light cycles,
// which is close to one cat loop and keeps them in step with the lights.
const RED = GREEN + YELLOW, TRIP = CYCLE * 7
const family = ({ path, clock, ...f }) => { const run = path.reduce((a, q, i) => [...a, i ? a[i - 1] + Math.hypot(q[0] - path[i - 1][0], q[1] - path[i - 1][1]) : 0], []); return { ...f, path, run, clock: clock(run, run.at(-1) + (f.count - 1) * f.gap) } }
const SWIM = [[110, 226], [200, 231], [240, 226], [290, 236], [324, 232.5]], LAND = [[352, 232], [386, 228.5], [396, 227], [448, 226.5], [466, 220], [490, 210]] // the last point is behind the buildings
// clock: the mother's [seconds, distance walked]; the little ones trail her at a fixed distance
export const DUCKS = {
  arrive: family({ count: 5, gap: 6.5, path: [...SWIM, ...LAND],
    clock: (run, end) => { const go = CYCLE + RED + 1; return [[1, 0], [go - 3, run[6]], [go, run[6]], [go + (end - run[6]) / 10, end]] } }),
  leave: family({ count: 5, gap: 6.5, path: [...SWIM, ...LAND].reverse(),
    clock: (run, end) => { const go = CYCLE * 3 + RED + 1; return [[go - 11, 0], [go - 4, run[2]], [go, run[2]], [go + (run[6] - run[2]) / 10, run[6]], [go + 42, end]] } }),
}
const mix1 = (pts, v, from, to) => { const i = Math.max(1, pts.findIndex(q => q[from] >= v - 1e-9)), a = pts[i - 1], b = pts[i]; return b[from] === a[from] ? a[to] : a[to] + (b[to] - a[to]) * (v - a[from]) / (b[from] - a[from]) }
export const walkerAt = ({ path, run, clock, gap }, i, t) => { const at = Math.max(0, Math.min(run.at(-1), (t <= clock[0][0] ? 0 : t >= clock.at(-1)[0] ? clock.at(-1)[1] : mix1(clock, t, 0, 1)) - i * gap)), pts = path.map((q, j) => [run[j], ...q]); return [mix1(pts, at, 0, 1), mix1(pts, at, 0, 2)] }
const drawDuck = (i, day) => { const [body, wing, beak] = day ? i ? ['#ffd94f', '#eebc2f', '#f08a2c'] : ['#fffdf6', '#dcd6c8', '#f08a2c'] : i ? ['#a89a5c', '#8b7d48', '#a06a3e'] : ['#a9aecb', '#868bab', '#a06a3e']
    return { size: i ? .62 : 1.1, step: .34, legs: `<path d="M-1-2V0M1.800-2V0" stroke="${beak}" stroke-width="1"/>`, body: `<path d="M-3.800-3.500Q-3-1.200 0-1.200H2Q5-1.400 5.800-5Q3.500-4.300 1-5.200H-1.500L-1.800-8H-5Q-4.800-5-3.800-3.500z" fill="${body}"/><circle cx="-3.400" cy="-8" r="2.100" fill="${body}"/><path d="M-5.200-8.300L-7.600-7.500L-5-6.900z" fill="${beak}"/><circle cx="-4" cy="-8.500" r=".5" fill="#20242c"/><path d="M-.6-4Q2-4.600 4-3.900Q2.500-2 .6-2.300z" fill="${wing}"/>` } }
function ducks(day) {
  const pc = t => (t / TRIP * 100).toFixed(2); let css = '', svg = ''
  for (const [name, f] of Object.entries(DUCKS)) for (let i = f.count - 1; i >= 0; i--) {
    const id = name[0] + i, { path, run, clock, gap } = f, inland = name === 'arrive', from = clock[0][0], to = clock.at(-1)[0], when = d => mix1(clock, d + i * gap, 1, 0), at = t => `transform:translate(${walkerAt(f, i, t).map(v => v.toFixed(1) + 'px').join()})`
    const stops = [...new Set([...clock.map(q => q[0]), ...run.map(when)].map(t => +t.toFixed(2)))].sort((a, b) => a - b), shore = pc(when(run[path.indexOf(SWIM.at(-1))])), { size, step, legs, body } = drawDuck(i, day)
    const swap = (k, first) => `@keyframes ${k}${id}{0%{opacity:${+first}}${shore}%,100%{opacity:${+!first}}}.${k}${id}{animation:${k}${id} ${TRIP}s step-end infinite}`
    css += `@keyframes m${id}{0%{${at(from)}}${stops.map(t => `${pc(t)}%{${at(t)}}`).join('')}100%{${at(to)}}}.m${id}{${at(from)};animation:m${id} ${TRIP}s linear infinite}` + swap('w', inland) + swap('l', !inland)
    svg += `<g class="m${id}"><g transform="scale(${inland ? -size : size} ${size})"><g class="l${id}">${legs}</g><g class="waddle" style="animation-delay:-${i * step / 2}s">${body}</g><path class="w${id}" d="M-6.500-1.200Q-3-.2 0-1T7.500-1M9 .3H13" stroke="#fff" stroke-width=".9" fill="none" stroke-linecap="round"/></g></g>`
  }
  return `<style>.waddle{animation:waddle .34s ease-in-out infinite alternate}@keyframes waddle{from{transform:rotate(-5deg)}to{transform:rotate(5deg)}}${css}</style>${svg}`
}

function view({ kind, day }) {
  const r = seeded(), wet = kind === 'rain' || kind === 'storm', gloomy = wet || kind === 'overcast' || kind === 'fog'
  let s = '<rect x="162" y="40" width="516" height="222" fill="url(#sky)"/>'
  if (!day && !gloomy) {
    s += times(50, () => `<circle class="twinkle" style="animation-delay:-${(r() * 4).toFixed(1)}s" cx="${(165 + r() * 510).toFixed(0)}" cy="${(44 + r() * 110).toFixed(0)}" r="${(.6 + r()).toFixed(1)}" fill="#fff"/>`)
    s += '<g class="shoot"><path d="M0 0L52-21" stroke="url(#trail)" stroke-width="2.200" stroke-linecap="round"/><circle r="1.800" fill="#fff"/></g>'
  }
  if (!gloomy) s += day
    ? `<g transform="translate(236 112)"><circle r="60" fill="#fff3b8" opacity=".25"/><g class="spin">${times(12, i => `<path d="M0-36V-45" transform="rotate(${i * 30})" stroke="#ffd54a" stroke-width="4" stroke-linecap="round"/>`)}</g><circle r="27" fill="#ffd23f"/><circle cx="-6" cy="-6" r="17" fill="#ffe27a" opacity=".7"/></g>`
    : '<g transform="translate(-50 22)"><circle cx="286" cy="90" r="52" fill="#fff6d0" opacity=".07"/><circle cx="286" cy="90" r="38" fill="#fff6d0" opacity=".08"/><path d="M294 64a27 27 0 1 0 17 38a22 22 0 1 1-17-38z" fill="#fdf3c8"/></g>'

  // One viewpoint: a flat above the promenade. Everything recedes to (352,178) on the horizon.
  const VX = 352, VY = 178
  const c = day
    ? gloomy
      ? { sea: '#6b8998', deep: '#55717f', sand: '#c3b697', walk: '#c9c4b8', road: '#8b9294', far: '#a3b0b8', mid: '#8b9aa5', side: ['#dcd8ce', '#d2cfc8', '#cdd3d6'], front: ['#b7b2a8', '#aca9a2', '#a5adb2'], glass: '#6d8290', tree: '#5d7a60', trunk: '#6d5a48' }
      : { sea: '#3aa3c4', deep: '#2583ad', sand: '#f0dca6', walk: '#e8dfcd', road: '#a9b0ae', far: '#b3cfdd', mid: '#94b3c6', side: ['#fffaf0', '#fbeedb', '#f0f5f6'], front: ['#e3d6c1', '#dcc4a4', '#cdd9de'], glass: '#7ba6bd', tree: '#5c9a5c', trunk: '#86633f' }
    : { sea: '#1b2f5c', deep: '#142449', sand: '#6e6270', walk: '#4a4a6c', road: '#2a2f50', far: '#2c3766', mid: '#28315c', side: ['#3c4576', '#434571', '#38477a'], front: ['#272e56', '#2c2d52', '#24305a'], glass: '#1b2145', tree: '#2f5a58', trunk: '#3a3048' }
  const shore = 'M352 180C322 181 318 187 336 197C356 209 326 238 276 262'
  s += `<rect x="162" y="${VY}" width="516" height="84" fill="${c.sea}"/><rect x="162" y="${VY}" width="516" height="84" fill="url(#depth)"/><rect x="162" y="${VY}" width="516" height="14" fill="${c.deep}" opacity=".7"/>`
  if (!gloomy) s += times(9, i => `<path class="twinkle" style="animation-delay:-${(i * .9) % 4}s" d="M${236 - 5 - i * 2.2 + (i % 3) * 4} ${182 + i * 8}h${10 + i * 3}" stroke="${day ? '#fff6cf' : '#fdf3c8'}" stroke-width="2" stroke-linecap="round" opacity=".7"/>`)
  s += times(8, i => `<path class="drift" style="animation-delay:-${i * .7}s" d="M${178 + (i * 53) % 110} ${188 + i * 9}h${8 + i * 2}" stroke="#fff" stroke-width="1.300" opacity=".3" stroke-linecap="round"/>`)
  if (!wet) s += `<g class="boat"><path d="M222 181h15l-3 4h-9z" fill="${day ? '#8a5a3c' : '#10162f'}"/><path d="M229 180V165L237 179zM227.500 180V168L222 179z" fill="${day ? '#fff' : '#8088ad'}"/></g>`

  // rolling waves, wider as they come closer
  s += times(4, i => `<path class="drift" style="animation-delay:-${i * 1.3}s;animation-duration:${4 + i}s" d="M${166 + i * 4} ${206 + i * 14}q${14 + i * 3}-${3 + i} ${28 + i * 6} 0t${28 + i * 6} 0" fill="none" stroke="#fff" stroke-width="${1 + i * .4}" opacity="${day ? .5 : .16}" stroke-linecap="round"/>`)
  if (day && !wet) s += times(3, i => `<g class="gull" style="animation-delay:-${i * 1.4 + 6}s"><path d="M0 ${120 + i * 9}q4-5 7 0q3-5 7 0" stroke="#fff" stroke-width="1.800" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`)
  // distant city, then the Azrieli towers further inland
  s += times(27, i => { const h = 7 + i * 1.1 + r() * 14; return `<rect x="${354 + i * 12}" y="${(186 - h).toFixed(0)}" width="12.500" height="${h.toFixed(0)}" fill="${c.far}"/>` })
  const lights = (x, y, w, h, dx, dy, on = c.glass) => { let o = '', l = ''; for (let b = y; b < y + h - dy * .7; b += dy) for (let a = x; a < x + w - dx * .5; a += dx) { const q = `M${a.toFixed(1)} ${b.toFixed(1)}h${(dx * .55).toFixed(1)}v${(dy * .5).toFixed(1)}h-${(dx * .55).toFixed(1)}z`; if (!day && r() < .45) l += q; else o += q } return `<path d="${o}" fill="${on}"/>` + (l && `<path d="${l}" fill="#ffd77a"/>`) }
  s += [[498, 98, 25, 'round'], [533, 112, 24, ''], [566, 126, 24, 'slant']].map(([x, y, w, top]) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${225 - y}" fill="${c.mid}"/>` + (top === 'round' ? `<ellipse cx="${x + w / 2}" cy="${y}" rx="${w / 2}" ry="3.500" fill="${c.mid}"/>` : top ? `<path d="M${x} ${y}L${x + w} ${y - 11}V${y}z" fill="${c.mid}"/>` : '')
    + lights(x + 3, y + 5, w - 5, 100, 5, 6.5, day ? '#ffffff55' : c.glass)).join('')

  // haze where the city meets the horizon
  s += `<rect x="340" y="120" width="338" height="100" fill="url(#air)"/>`
  // land: road, promenade, beach, surf
  s += `<path d="M352 179H678V262H400z" fill="${c.walk}"/><path d="M352 179C352 196 398 220 424 262H400C378 222 344 196 352 179z" fill="${c.walk}"/>`
  s += `<path d="${shore}H404C382 222 346 196 352 179z" fill="${c.sand}"/><path class="surf" d="${shore}" fill="none" stroke="#fff" stroke-width="3" opacity="${day ? .8 : .35}" stroke-linecap="round"/>`
  if (day && !gloomy) s += [[342, 212, .6, '#e8604c'], [352, 228, .8, '#f4b740'], [336, 246, 1.1, '#4d9de0'], [368, 249, 1.1, '#e8604c']].map(([x, y, k, f]) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0V-9" stroke="#8a6a4a" stroke-width="1.500"/><path d="M-9-8Q0-19 9-8z" fill="${f}"/><path d="M-3-8Q0-17 3-8z" fill="#fff" opacity=".8"/></g>`).join('')

  // seafront road: wet sand, bike-path dashes
  s += `<path d="M352 180C322 181 318 187 336 197C356 209 326 238 276 262H290C338 238 364 209 342 197C326 188 330 183 352 180z" fill="#5b6f78" opacity=".28"/><path d="M356 181C362 200 398 226 414 262" stroke="#fff" stroke-width="1" stroke-dasharray="3 4" fill="none" opacity=".45"/>`
  const [street, near, signal] = road(day)
  s += street + ducks(day) + near

  // seafront blocks, far to near, side walls aimed at the vanishing point
  const base = x => 184 + (x - 372) * .3
  ;[[396, 15, 24, 9], [418, 19, 40, 10], [446, 22, 34, 12], [476, 27, 58, 14], [514, 31, 44, 17], [556, 36, 74, 20], [604, 42, 58, 24], [656, 60, 112, 27]].forEach(([x, w, h, d], i) => {
    const b = base(x), t = b - h, f = d / (x - VX), px = x - d, py = y => y + (VY - y) * f, n = v => v.toFixed(1), k = .5 + (x - 396) / 330
    s += `<path d="M${x} ${n(t)}L${px} ${n(py(t))}V${n(py(b))}L${x} ${n(b)}z" fill="${c.side[i % 3]}"/><path d="M${x} ${n(t)}h${w}V${n(b)}H${x}z" fill="${c.front[i % 3]}"/>`
    // balconies on the sea side, windows on the street side, a water tank on the roof
    let bal = ''; for (let y = t + 7 * k; y < b - 5 * k; y += 9 * k) bal += `M${x - 1} ${n(y)}L${n(px + 1)} ${n(py(y))}`
    s += `<path d="${bal}" stroke="${day ? c.glass : '#ffd77a'}" stroke-width="${n(3 * k)}" opacity="${day ? .75 : .5}"${day ? '' : ` stroke-dasharray="${n(4 * k)} ${n(5 * k)}"`}/>`
    s += lights(x + 3 * k, t + 6 * k, w - 4 * k, h - 8 * k, 8 * k, 9 * k)
    s += `<path d="M${n(x + w * .3)} ${n(t)}v-${n(5 * k)}h${n(7 * k)}v${n(5 * k)}z" fill="${c.front[(i + 1) % 3]}"/>`
    s += [0, 1, 2].map(j => `<circle cx="${n(px - 1 + j * d * .5)}" cy="${n(py(b) + (b - py(b)) * j * .5 - 1)}" r="${n((3.5 + (j % 2) * 1.500) * k)}" fill="${c.tree}"/>`).join('')
  })
  s += [[355, 196, .28], [360, 211, .4], [366, 232, .58], [374, 262, .8]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0Q5-22 1-44" stroke="${c.trunk}" stroke-width="4" fill="none"/><g class="palm" style="transform-origin:1px -44px" fill="${c.tree}">${[-168, -140, -100, -62, -20, 12, 165].map(a => `<path d="M0 0Q12-9 26 3Q12-2 0 3z" transform="translate(1 -44) rotate(${a})"/>`).join('')}</g></g>`).join('')

  s += signal // in front of the buildings behind it
  // promenade street lamps
  if (!day) s += [[357, 187, .8], [365, 199, 1.1], [379, 213, 1.5], [396, 232, 2], [415, 256, 2.6]].map(([x, y, k]) => `<circle cx="${x}" cy="${y - 6 * k}" r="${k * 4}" fill="#ffd98a" opacity=".22"/><path d="M${x} ${y}v-${6 * k}" stroke="#1a1c33" stroke-width="${k * .6}"/><circle cx="${x}" cy="${y - 6 * k}" r="${k}" fill="#ffe9b0"/>`).join('')

  // treetops below our window
  s += times(14, i => { const x = 512 + i * 13, q = 6 + r() * 7; return `<circle cx="${x.toFixed(0)}" cy="${(264 - r() * 3).toFixed(0)}" r="${q.toFixed(1)}" fill="${c.tree}"/><circle cx="${(x - 2).toFixed(0)}" cy="${(260 - r() * 3).toFixed(0)}" r="${(q * .5).toFixed(1)}" fill="#fff" opacity=".1"/>` })

  const n = { clear: 1, cloudy: 4, overcast: 8, fog: 3, rain: 8, storm: 9 }[kind]
  const tint = day ? (wet ? '#7f8c98' : gloomy ? '#c3ccd1' : '#fff') : (wet ? '#39415c' : '#6a7299')
  s += times(n, i => `<g class="cloud" style="animation-duration:${70 + (i % 4) * 18}s;animation-delay:-${i * 17 + 9}s"><g transform="translate(0 ${88 + (i * 23) % 44}) scale(${(.7 + (i % 3) * .3).toFixed(1)})" fill="${tint}" opacity=".88"><circle cx="24" r="16"/><circle cx="48" cy="-9" r="22"/><circle cx="74" cy="-1" r="17"/><rect x="8" y="-2" width="84" height="18" rx="9"/></g></g>`)
  if (kind === 'fog') s += '<rect x="162" y="40" width="516" height="222" fill="url(#haze)"/>' + times(3, i => `<ellipse class="mist" style="animation-delay:-${i * 4}s" cx="${330 + i * 90}" cy="${150 + i * 34}" rx="260" ry="20" fill="${day ? '#fff' : '#9aa2b8'}" opacity=".3"/>`)
  if (kind === 'storm') s += '<g class="bolt"><rect x="162" y="40" width="516" height="222" fill="#dfe6ff" opacity=".45"/><path d="M262 70L236 130H254L238 186L284 118H264L282 70z" fill="#fff3a6"/></g>'
  if (wet) {
    const drops = times(kind === 'storm' ? 95 : 60, () => { const x = (160 + r() * 560).toFixed(0), y = (r() * 222).toFixed(0); return `M${x} ${y}l-4 14M${x} ${+y + 222}l-4 14` })
    s += `<path class="rain" d="${drops}" stroke="#dbeaf6" stroke-width="1.600" opacity=".6" stroke-linecap="round"/>`
    s += times(9, i => `<ellipse class="trickle" style="animation-delay:-${(i * 1.3).toFixed(1)}s" cx="${185 + i * 58}" cy="${50 + (i * 37) % 80}" rx="2" ry="3.500" fill="#eef6fc" opacity=".7"/>`)
  }
  return s
}

// Three double-hung windows: white casing, wooden sashes, bars only in the upper half.
export const PANES = [110, 322, 534], PW = 196, TOP = 30, BOTTOM = 264
function sashes(trim, [light, wood, dark], shade) {
  const frame = (x, y, w, h, t, c) => `<rect x="${x + t / 2}" y="${y + t / 2}" width="${w - t}" height="${h - t}" fill="none" stroke="${c}" stroke-width="${t}"/>`
  return PANES.map(x => `<g transform="translate(${x} 0)">`
    + frame(0, TOP, PW, BOTTOM - TOP, 5, dark)
    // upper sash
    + frame(5, 35, 186, 115, 8, wood) + `<path d="M46 43V142M150 43V142M13 66H183M13 119H183" stroke="${wood}" stroke-width="3.500"/><path d="M13 43.500H183" stroke="${dark}" opacity=".6"/>`
    // lower sash sits in front, so it throws a small shadow and has chunkier rails
    + `<rect x="15" y="155" width="166" height="5" fill="#000" opacity=".22"/>` + frame(5, 145, 186, 116, 10, wood) + `<rect x="5" y="251" width="186" height="10" fill="${wood}"/>`
    + `<path d="M5 145.700H191M15 251H181" stroke="${light}" stroke-width="1.500"/><path d="M5 155H191M15.500 155V251M180.500 155V251" stroke="${dark}" stroke-width="1" opacity=".7"/>`
    + `<rect x="88" y="141" width="20" height="5" rx="2" fill="${dark}"/><circle cx="104" cy="141.500" r="3" fill="${light}"/><path d="M84 257h28" stroke="${dark}" stroke-width="2.500" stroke-linecap="round"/>`
    // small Minecraft-style glint on the glass
    + `<path shape-rendering="crispEdges" d="${[[0, 3], [1, 2], [2, 1], [3, 0], [2, 4], [3, 3], [4, 2], [5, 1]].map(([a, b]) => `M${24 + a * 5} ${166 + b * 5}h5v5h-5z`).join('')}" fill="#fff" opacity=".22"/></g>`).join('')
    + [306, 518].map(x => `<rect x="${x}" y="${TOP}" width="16" height="${BOTTOM - TOP}" fill="${trim}"/><path d="M${x + 4} ${TOP}V${BOTTOM}M${x + 12} ${TOP}V${BOTTOM}" stroke="${shade}" stroke-width="1.200"/>`).join('')
}

// ---------- butterfly: one wing as pixels, mirrored ----------
const WING = ['..wg..', 'bB.d..', 'BLBb..', 'bBLBb.', 'BLBbBb', 'bBBLbB', '.BbBBb', '..bBbd', '.bLBb.', '.BbB..', '..b...']
const PIXEL = { w: '#ffffff', g: '#8b93a8', L: '#a9caff', B: '#6796ec', b: '#3a63c2', d: '#1d3272' }
export const VISIT = { clip: 'perch', land: 8.5, sneeze: 10.5, off: 10.6 } // seconds into the clip, on sunny days
function butterfly() {
  const wing = WING.flatMap((row, y) => [...row].map((c, x) => c === '.' ? '' : `<rect x="${(x - 6) * 2.5 - .6}" y="${(y - 5) * 2.5}" width="2.600" height="2.600" fill="${PIXEL[c]}"/>`)).join('')
  const both = flap => `<g shape-rendering="crispEdges"><g${flap}><use href="#wing"/></g><g transform="scale(-1 1)"><g${flap}><use href="#wing"/></g></g><path d="M-1.250-9h2.500v21h-2.500z" fill="#131c38"/></g>`
  const total = loopSeconds(), t0 = startOf(VISIT.clip), pc = t => ((t0 + t) / total * 100).toFixed(3)
  const key = ([t, x, y, tilt = 0], how = '') => `${pc(t)}%{transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${tilt.toFixed(1)}deg)${how}}`
  const sat = Array.from({ length: Math.round((VISIT.off - VISIT.land) * 10) }, (_, i) => { const t = VISIT.land + i / 10; return [t, ...noseAt(t0 + t + .05)] }) // rides along on every frame of his head
  // one slow wandering line in from the right, and out again after the sneeze
  const nose = sat[0].slice(1), last = sat.at(-1).slice(1)
  const come = [[.3, [880, 335]], [1.8, [800, 300]], [3.2, [722, 338]], [4.7, [655, 296]], [6.1, [590, 262]], [7.3, [548, 258]], [VISIT.land, nose]]
  const go = [[VISIT.off, last], [11.3, [574, 262]], [12.6, [628, 292]], [14.2, [694, 318]], [15.8, [752, 290]], [17.4, [816, 318]], [18.9, [885, 292]]]
  const beat = total / 104 // a few flaps lift it, then it glides and sinks a little
  const drift = path => {
    const from = path[0][0], to = path.at(-1)[0]
    const spot = t => { const [x, y] = along(path, t), calm = Math.min(1, Math.abs(t - VISIT.land) / 1.2, Math.abs(t - VISIT.off) / .8), u = (t0 + t) % beat / beat; return [x + calm * 5 * Math.sin(t * 2.3), y - calm * 11 * (u < .64 ? (1 - Math.cos(Math.PI * u / .64)) / 2 : (1 + Math.cos(Math.PI * (u - .64) / .36)) / 2), calm] }
    return Array.from({ length: Math.round((to - from) * 10) + 1 }, (_, i) => { const t = Math.min(to, from + i / 10), [x, y, calm] = spot(t), vx = (spot(Math.min(to, t + .2))[0] - spot(Math.max(from, t - .2))[0]) / .4; return [t, x, y, calm * Math.max(-16, Math.min(16, vx * .28))] })
  }
  const css = `@keyframes fly{0%{transform:translate(880px,335px)}${drift(come).slice(0, -1).map(k => key(k)).join('')}${sat.map(k => key(k, ';animation-timing-function:step-end')).join('')}${drift(go).map(k => key(k)).join('')}100%{transform:translate(885px,292px)}}
@keyframes flap{0%,16%,32%,48%,64%{transform:none}8%,24%,40%,56%{transform:scaleX(.3)}82%{transform:scaleX(.88)}100%{transform:none}}
@keyframes sat{0%{opacity:0}${pc(VISIT.land)}%{opacity:1}${pc(VISIT.off)}%,100%{opacity:0}}@keyframes air{0%{opacity:1}${pc(VISIT.land)}%{opacity:0}${pc(VISIT.off)}%,100%{opacity:1}}@keyframes achoo{0%{opacity:0}${pc(VISIT.sneeze)}%{opacity:1}${pc(VISIT.sneeze + 1.1)}%,100%{opacity:0}}
.fly{transform:translate(880px,335px);animation:fly ${total}s linear infinite}.flap{animation:flap ${beat.toFixed(4)}s ease-in-out infinite}.sat{opacity:0;animation:sat ${total}s step-end infinite}.air{animation:air ${total}s step-end infinite}.achoo{opacity:0;animation:achoo ${total}s step-end infinite}`
  return `<style>${css}</style><defs><g id="wing">${wing}</g></defs><text class="pop achoo" x="546" y="318" style="font-size:14px">achoo!</text><g class="fly"><g class="air">${both(' class="flap"')}</g><g class="sat">${both(' transform="scale(.5 1)"')}</g></g>`
}

// ---------- cat: pixel art, every pose stands on (0,0) ----------
// Shapes are described in scene units, then sampled onto a coarse grid and outlined, so each frame is real pixels.
const PX = 2, INK = '#0d0c0e', FURS = { fur: '#322f33', hi: '#4d494f', low: '#262428', far: '#1f1d21' }
const ell = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
// thick line through [x, y, radius] points
const cap = (...pts) => (x, y) => pts.slice(1).some(([bx, by, br], i) => {
  const [ax, ay, ar] = pts[i], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(x - ax - dx * t, y - ay - dy * t) <= ar + (br - ar) * t
})
const tri = (a, b, c) => (x, y) => { const s = (p, q) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]), v = [s(a, b), s(b, c), s(c, a)]; return v.every(n => n >= 0) || v.every(n => n <= 0) }
const ground = t => (x, y) => y < 0 && t(x, y) // flat where it rests on something

// parts: [test, colour, edge?]. 'body' colour is shaded from its own shape; edge draws a line where it overlaps.
function pixels(parts, { outline = true, skip } = {}) {
  const N = 52, S = N * 2, grid = new Array(S * S), at = i => (i - N + .5) * PX, near = [1, -1, S, -S]
  const each = f => { for (let j = 1; j < S - 1; j++) for (let i = 1; i < S - 1; i++) f(j * S + i, at(i), at(j)) } // the rim stays empty, so neighbours always exist
  for (const [test, colour, edge] of parts) {
    const hit = new Uint8Array(S * S)
    each((k, x, y) => { if (test(x, y)) hit[k] = 1 })
    if (edge) each(k => { if (grid[k] && !hit[k] && near.some(d => hit[k + d])) grid[k] = INK })
    each((k, x, y) => { if (hit[k]) grid[k] = colour === 'body' ? !test(x, y - PX * 2) ? FURS.hi : !test(x, y + PX * 2) ? FURS.low : FURS.fur : FURS[colour] ?? colour })
  }
  for (let pass = 0; pass < 2; pass++) { const nicks = []; each(k => { if (grid[k]) return; const around = near.map(d => grid[k + d]).filter(Boolean); if (around.length > 2) nicks.push([k, around[0]]) }); nicks.forEach(([k, c]) => { grid[k] = c }) }
  if (outline) { const add = []; each((k, x, y) => { if (!grid[k] && !skip?.(x, y) && near.some(d => grid[k + d])) add.push(k) }); add.forEach(k => { grid[k] = INK }) }
  const runs = {} // colour -> path, each run drawn relative to the end of the last
  for (let j = 0; j < S; j++) for (let i = 0; i < S;) {
    const c = grid[j * S + i]; let n = 1
    if (c) { while (i + n < S && grid[j * S + i + n] === c) n++; const r = runs[c]; runs[c] = { d: r ? `${r.d}m${i - r.x}${j - r.y < 0 ? '' : ' '}${j - r.y}h${n}` : `M${i - N} ${j - N + .5}h${n}`, x: i + n, y: j } }
    i += n
  }
  return Object.entries(runs).map(([c, { d }]) => `<path stroke="${c}" d="${d}"/>`).join('')
}

// ---- Shoko: plain charcoal coat, golden almond eyes, sturdy build; drawn from the character sheet
const EAR = '#a87272', EAR2 = '#825656', NOSE = '#c98484', EYE = '#e9b93f', EYE2 = '#fff0b5', WHISKER = '#a39fa6', WHITE = '#f1eef2', TONGUE = '#ee7f92', BOW = '#3f82e8'
const box = (x, y, w = 1, h = 1) => (a, b) => a >= x && a < x + w * 2.5 && b >= y && b < y + h * 2.5
const almond = (cx, cy, w, h) => (x, y) => Math.abs(y - cy) <= h * (1 - Math.abs((x - cx) / w) ** 2.8)
function head(view, X, Y, m = 1) { // m = -1 looks left
  const mv = t => (x, y) => t((x - X) * m, y - Y), p = (t, c, e) => [mv(t), c, e]
  const mix = (a, b, w) => a + (b - a) * w, mixTri = (a, b, w) => tri(...a.map((q, i) => [mix(q[0], b[i][0], w), mix(q[1], b[i][1], w)]))
  // ears: seen from the front (w = 0) to profile (w = 1)
  const NEAR = [[-19, -1], [-19, -28], [-3, -10]], NEAR2 = [[-13, -4], [-6, -29], [7, -9]], OFF = [[19, -1], [19, -28], [3, -10]], OFF2 = [[13, -5], [11, -26], [1, -9]]
  const IN = [[-16, -6], [-16.5, -22], [-7, -10]], IN2 = [[-7, -8], [-4.5, -23], [3, -10]]
  const skull = w => (x, y) => ell(0, 0, mix(19, 16, w), 13.5)(x, y) || ell(0, 4, mix(18, 14, w), 10)(x, y) || ell(12 * w, 5, 8, 6)(x, y)
  const iris = (x, rx, h = 5) => p(almond(x, -1, rx, h), EYE)
  const sneeze = view === 'achoo' || view === 'tickle'
  if (view === 'side' || sneeze || view === 30 || view === 60) {
    const w = view === 'side' || sneeze ? 1 : view / 90, x1 = mix(-8.5, 7.5, w), x2 = view === 30 ? 11.5 : 14
    return [
      p(mixTri(OFF, OFF2, w), view === 30 ? 'body' : 'far'), ...(view === 30 ? [p(tri([15.5, -7], [17, -22], [8, -10]), EAR)] : []),
      p(mixTri(NEAR, NEAR2, w), 'body', true), p(mixTri(IN, IN2, w), EAR),
      p(skull(w), 'body'),
      ...(sneeze ? [p(cap([x1 - 4.5, -3, 1.2], [x1 + 3.5, 0, 1.2], [x1 - 4.5, 2.5, 1.2]), WHISKER)] : [iris(x1, mix(7, 4.8, w)), p(box(x1 + 2 * w - 1.25, -4.5, 1, 3), INK), p(box(x1 - 3, -4), EYE2)]),
      ...(w < 1 ? [iris(x2, view === 30 ? 4.6 : 2.2, 4.4), p(box(x2, -4, 1, 2.6), INK)] : []),
      p(box(mix(-1.25, 17.5, w), mix(3.5, 2, w)), NOSE), ...(view === 'achoo' ? [p(ell(14, 10, 5, 4), '#4a1c22'), p(ell(13, 11.5, 2.8, 1.8), TONGUE)] : [p(box(mix(-3.75, 11, w), 8.5, mix(3, 2, w)), INK)]),
      p(box(mix(-23, 1, w), 4.5, 3, .8), WHISKER), p(box(mix(-22, -2, w), 8.5, 3, .8), WHISKER), ...(view === 30 ? [p(box(19, 3, 3, .8), WHISKER), p(box(18, 8, 3, .8), WHISKER)] : []),
    ]
  }
  if (view === 120 || view === 150) { // between side (90) and back (180)
    const w = (view - 90) / 90
    return [p(mixTri(OFF2, OFF, w), 'body'), p(mixTri(NEAR2, NEAR, w), 'body', true), p((x, y) => skull(1 - w)(x, y), 'body'), ...(view === 120 ? [p(almond(12.5, -1, 2, 3.5), EYE)] : [])]
  }
  const back = view === 'back', cross = view === 'annoyed', yawn = view === 'yawn'
  const ear = cross ? [[18, -2], [33, -17], [4, -11]] : OFF
  const inner = cross ? [[17, -5], [28, -14], [9, -9]] : IN.map(([x, y]) => [-x, y])
  const flipX = (t, s) => t.map(([x, y]) => [x * s, y])
  const eyes = s => ['sleep', 'blink', 'happy', 'yawn'].includes(view)
    ? [p((x, y) => { const u = x * s - 8.7, arc = (view === 'sleep' || view === 'blink' ? 1 : -1) * 2.6 * (1 - (u / 5.5) ** 2); return Math.abs(u) < 5.5 && Math.abs(y - arc) < 1.1 }, WHISKER)]
    : [p(almond(8.9 * s, -1, 7, 5.6), EYE), p(box(8.9 * s - 1.25, -5, 1, 3.4), INK), p(box(8.9 * s - 4.5, -4), EYE2),
      ...(cross ? [p((x, y) => y < 1 - Math.abs(x) * .16 && y > -8 && Math.abs(x - 8.9 * s) < 7.5, 'fur')] : [])]
  const mouth = yawn || view === 'happy' ? [p(ell(0, yawn ? 9.5 : 9, yawn ? 5.5 : 6, yawn ? 5.5 : 4), '#4a1c22'), p(ell(0, yawn ? 12 : 10.5, 3.6, 2.4), TONGUE), ...(yawn ? [-1, 1].map(s => p(box(3 * s - 1, 5, .8), WHITE)) : [])]
    : view === 'blep' ? [p(box(-3.75, 8, 3), INK), p(box(-1.25, 10, 1.2, 1.4), TONGUE)] : [p(box(-1.25, 6.5), INK), p(box(-3.75, 8.5, 3, .8), INK)]
  return [
    ...[-1, 1].flatMap(s => [p(tri(...flipX(ear, s)), 'body'), ...(back ? [] : [p(tri(...flipX(inner, s)), EAR)])]),
    p(skull(0), 'body'),
    ...(back ? [] : [
      ...eyes(-1), ...eyes(1), p(box(-1.25, 3.5), NOSE), ...mouth,
      ...[-1, 1].flatMap(s => [p(cap([17 * s, 4, .9], [27 * s, 2, .9]), WHISKER), p(cap([16 * s, 8, .9], [26 * s, 10, .9]), WHISKER)]),
    ]),
  ]
}
// Collar and bow, placed from the head so they go wherever the neck goes. Shown only while he is wearing them.
// [dx, dy] slides it onto the neck in poses where the body is behind the head.
function bow(view, X, Y, m, [dx, dy] = [0, 0]) {
  if (view === 'sleep') return '' // tucked under his chin
  const loops = (x, y, w, h) => [[tri([x + 1, y], [x - w, y - h], [x - w, y + h]), BOW], [tri([x - 1, y], [x + w, y - h], [x + w, y + h]), BOW], [box(x - w + 2, y - 2.5), '#a9d0ff'], [box(x + w - 4.5, y - 2.5), '#a9d0ff'], [ell(x, y, 2.8, 3.2), '#f4f8ff']]
  X += dx; Y += dy
  const turn = typeof view === 'number' ? Math.sin(view * Math.PI / 180) : 0
  const parts = turn ? [[cap([X - m * 9, Y + 10, 2.2], [X + m * (10 - 5 * turn), Y + 12, 2.2]), BOW], ...(view < 90 ? loops(X + m * 3 * turn, Y + 16, 11 - 3 * turn, 7 - turn) : view === 120 ? [[tri([X + m * 4, Y + 15], [X + m * 12, Y + 10], [X + m * 12, Y + 21]), BOW]] : [])]
    : view === 'back' ? [[cap([X - 8, Y + 12, 2.2], [X + 8, Y + 12, 2.2]), BOW]]
    : view === 'side' ? [[cap([X - m * 17, Y + 8, 2.2], [X - m * 5, Y + 18, 2.2]), BOW], ...loops(X - m * 5, Y + 19, 7.5, 5.5)]
    : [[cap([X - 10, Y + 11, 2.2], [X + 10, Y + 11, 2.2]), BOW], ...loops(X, Y + 16, 11, 7)]
  return `<g class="bow">${pixels(parts)}</g>`
}
const snap = v => Math.round(v / PX) * PX
const SNEEZE = ['tickle', 'achoo']
const headAt = (yaw, X, Y, face, neck) => {
  X = snap(X); Y = snap(Y); neck = neck?.map(snap) ?? neck // whole pixels only: between them the ear tips get redrawn and seem to twitch
  const a = Math.abs(yaw), m = yaw < 0 ? -1 : 1, view = face ?? (a === 0 ? 'front' : a === 90 ? 'side' : a === 180 ? 'back' : a)
  return `<g transform="translate(${X / PX} ${Y / PX})">${neck === null ? '' : once(['bow', view, m, neck], () => bow(SNEEZE.includes(view) ? 'side' : view, 0, 0, m, neck))}${once(['head', view, m], () => pixels(head(view, 0, 0, m)))}</g>`
}
// ---- legs: a real cat walk. One paw lands at a time (hind, front, other hind, other front), each planted for
// about 2/3 of the stride. Paw positions come first, then the joints are solved to reach them, so paws never skate.
// Body, paws and keys all tick on the same FRAME, so a key sinks on the very tick its paw touches down.
const STEP = 1, FRAME = .05, FAR = 7, PLANTED = .65, SPEED = 58.7, REACH = SPEED * STEP * PLANTED
// [hip or shoulder x, phase in seconds, on the far side?, hind leg?]
export const LEGS = [[-24, .5, true, true], [30, .25, true, false], [-27, 0, false, true], [28, .75, false, false]]
// two bones from a to b; bend = 1 puts the joint in front, -1 behind
function elbow([ax, ay], [bx, by], l1, l2, bend) {
  const dx = bx - ax, dy = by - ay, d = Math.min(Math.hypot(dx, dy), l1 + l2 - .01), k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)) * bend, L = Math.hypot(dx, dy)
  return [ax + dx / L * k + dy / L * h, ay + dy / L * k - dx / L * h]
}
function joints([x, delay, , hind], t) {
  const q = ((t + delay) / STEP + 1e-6) % 1, down = q < PLANTED, u = (q - PLANTED) / (1 - PLANTED)
  const lift = down ? 0 : Math.sin(Math.PI * u) * (hind ? 6 : 8)
  const px = x + (hind ? 5 : 1) + (down ? REACH / 2 - REACH * q / PLANTED : -REACH / 2 + REACH * (1 - Math.cos(Math.PI * u)) / 2), py = -3 - lift
  const peel = down ? Math.max(0, q / PLANTED - .7) / .3 : 1 - u // heel rises as the paw gets ready to leave
  const ankle = hind ? [px - 7 + 3 * peel, py - 9 - 2 * peel] : [px - 1 + 5 * (down ? 0 : Math.sin(Math.PI * Math.min(1, u * 1.25))), py - 5 - (down ? 2 * peel : 0)]
  const top = [x, -33], mid = hind ? elbow(top, ankle, 14, 15, 1) : elbow(top, ankle, 14.5, 16, -1)
  return { top, mid, ankle, px, py, lift, down, fold: down ? 0 : Math.sin(Math.PI * Math.min(1, u * 1.25)) }
}
function legShapes(l, t) {
  const { top, mid, ankle, px, py, lift, down, fold } = joints(l, t), [, , far, hind] = l, c = far ? 'far' : 'fur'
  return [
    [hind ? cap([...top, far ? 5.5 : 9], [...mid, 5.2]) : far ? cap([...top, 5.5], [...mid, 4.4]) : cap([top[0] + (px - top[0]) * .12, down ? -42 : -40, 5], [...top, 7], [...mid, 4.6]), c], // haunch, or shoulder blade rolling over the planted leg
    [cap([...mid, hind ? 4.6 : 4.2], [...ankle, 3]), c], [cap([...ankle, 2.9], [px, py, 3]), c],
    [cap([px - .5, py, 3], [px + 4 - fold * (hind ? 2 : 5), py + .2 + fold * 2, 2.8]), far ? 'far' : 'hi'],
  ]
}
const trunkAt = t => { const b = Math.cos(4 * Math.PI * t / STEP); return cap([-29, -35.5 - b, 11], [-4, -33.5, 11], [26, -35.5 + b, 11.5]) }
const TRUNK = trunkAt(STEP / 8), NECK = cap([28, -40, 9], [44, -47, 8])
const contact = ({ px, lift }) => `<ellipse cx="${((px + 1.5) / PX).toFixed(1)}" cy="0" rx="${(3.4 - lift * .15).toFixed(1)}" ry=".8" fill="#000" opacity="${(.42 - lift * .04).toFixed(2)}"/>`
const shade = (rx, x = 0) => `<ellipse cx="${x}" cy="-2" rx="${rx}" ry="5" fill="#000" opacity=".2"/>`
const TAILROOT = () => cap(...tailOf(STAND).slice(0, 3).map(([a, h]) => [a, -h, 4.6])) // no line where the tail joins
// one whole frame of the walk (rise: going uphill), at stride time t
const stride = (t, rise = 0) => {
  const on = (g, up) => `<g transform="matrix(1 ${-rise} 0 1 0 ${-up})">${g}</g>`, legs = far => { const mine = LEGS.filter(l => l[2] === far); return `<g class="px">${mine.map(l => contact(joints(l, t))).join('')}${pixels(mine.flatMap(l => legShapes(l, t)), far ? {} : { skip: TRUNK })}</g>` }
  const k = Math.sin(2 * Math.PI * t / STEP), tail = tailOf({ ...STAND, tail: STAND.tail.map((d, i) => d + k * i * 4) }).map(([a, h], i) => [a, -h, 5 - i * .28])
  return shade(46, 2) + on(legs(true), FAR) + `<g class="px">${pixels([[cap(...tail), 'body']], { skip: TRUNK })}</g><g class="px">${pixels([[trunkAt(t), 'body'], [NECK, 'fur']], { skip: TAILROOT() })}</g>` + on(legs(false), 0) + `<g class="px">${headAt(90, STAND.head[0], -STAND.head[1], undefined, [-6.8, -4])}</g>`
}

// The cat's loop: [pose, seconds, fromX, fromY, toX, toY]. Edit this list to change his routine.
// Keep times on the FRAME grid and the total a whole number of STEPs (test.mjs checks).
// ---- one body for everything but walking and leaping. Points are [forward, height(, radius)] in the cat's own
// frame; the body can face any way (yaw: 90 right, -90 left, 0 at you, 180 away), front and back turning separately,
// so the spine bends in a turn. The tail hangs off the hips as a chain of angles, so it cannot come loose.
const gait = (t, dir) => { // the paws exactly as the walk has them at time t
  const f = (far, hind) => { const { px, py } = joints(LEGS.find(l => l[2] === far && l[3] === hind), t); return [px, -py] }, left = dir < 0
  return { fl: f(!left, false), fr: f(left, false), hl: f(!left, true), hr: f(left, true) }
}
const STAND = { hip: [-29, 35.5, 11], mid: [-4, 33.5, 11], chest: [26, 35.5, 11.5], head: [50, 53], tb: [-8, 4], hock: 0, tail: [198, 222, 226, 203, 168], wag: 0 } // head low and forward, tail hanging
const SIT = { hip: [2, 13, 14], mid: [12, 25, 13], chest: [25, 41, 10.5], head: [33, 62], tb: [-11, -6], hock: 1, tail: [188, 184, 176, 160, 135], fl: [30, 3], fr: [28, 3], hl: [18, 3], hr: [16, 3] }
const SPHINX = { hip: [-12, 14, 14.5], mid: [8, 15, 13], chest: [30, 16, 11.5], head: [44, 34], tb: [-12, -6], hock: 1, tail: [190, 187, 183, 172, 155], fl: [52, 3], fr: [48, 3], hl: [4, 3], hr: [2, 3] }
const CURL = { hip: [-10, 15, 16.5], mid: [8, 16, 16.5], chest: [26, 13, 13], head: [38, 14], tb: [-13, -6], hock: 1, tail: [225, 290, 345, 358, 362], fl: [46, 3], fr: [42, 3], hl: [6, 3], hr: [4, 3] }
const BOWED = { hip: [-12, 36, 11], mid: [10, 24, 10.5], chest: [32, 14, 10], head: [46, 31], tb: [-7, 6], hock: 0, tail: [140, 122, 100, 78, 62], fl: [58, 3], fr: [54, 3], hl: [-4, 3], hr: [-6, 3] }
const CROUCH = { hip: [-20, 18, 12], mid: [0, 19, 11], chest: [22, 23, 10], head: [38, 38], tb: [-9, 2], hock: .6, tail: [196, 190, 176, 158, 138], fl: [30, 3], fr: [27, 3], hl: [-6, 3], hr: [-8, 3] }
const LOUNGE = { hip: [-22, 16, 16], mid: [-2, 15, 12.5], chest: [20, 20, 12], head: [32, 41], tb: [-12, -7], hock: 1, tail: [200, 232, 262, 285, 320], fl: [44, 3], fr: [40, 3], hl: [-6, 3], hr: [-8, 3] }
const ahead = (pose, d) => Object.fromEntries(Object.entries(pose).map(([k, v]) => [k, ['hip', 'mid', 'chest', 'head', 'fl', 'fr', 'hl', 'hr'].includes(k) ? [v[0] + d, ...v.slice(1)] : v]))
const facing = yaw => ({ front: yaw, rear: yaw, look: yaw })

// ---- actions: [seconds, { part: where it is by then }]. A part left out keeps going to its next mention.
const shift = (t, keys) => keys.map(([k, v]) => [k + t, v])
// head turns are quick flicks with long rests between: [when, yaw]
const looks = list => list.flatMap(([t, yaw], i) => [...(i ? [[t, { look: list[i - 1][1] }]] : []), [t + (i ? .35 : 0), { look: yaw }]])
// stop, draw the back paws in one at a time, fold the hips down, let them settle, tail last
const pace = (keys, k, until = 99) => keys.map(([t, v]) => [t <= until ? t * k : t, v])
const sitDown = (feet, yaw) => pace([
  [0, { ...STAND, ...feet, look: yaw }], [.3, { fl: [30, 3], fr: [28, 3], head: [43, 62], chest: [26, 38, 10], hl: feet.hl, hr: feet.hr, hip: [-27, 35, 10.5], hock: 0 }],
  [.5, { hl: [0, 8] }], [.7, { hl: [18, 3], hr: feet.hr, hip: [-17, 29, 12], mid: [1, 33, 11], hock: .4 }], [.9, { hr: [2, 7] }],
  [1.1, { hr: [16, 3] }], [1.45, { hip: [2, 12, 14.5], hock: 1, mid: [13, 27, 13], chest: [26, 43.5, 10.5], head: [35, 66.5] }], [2.1, { ...SIT, tail: SIT.tail.map(d => d - 8) }], [2.6, { tail: SIT.tail }], // sits up tall, then sinks into it
], .6)
// weight forward, hips up, step back out
const standUp = (feet, yaw) => pace([
  [0, { ...SIT, look: yaw }], [.3, { chest: [29, 38, 10], head: [41, 59], hip: SIT.hip, mid: SIT.mid, hl: SIT.hl, hr: SIT.hr, hock: 1, fl: SIT.fl, fr: SIT.fr }],
  [.65, { hip: [-16, 32, 11], mid: [2, 34, 10.5], hock: .2, hl: [4, 7], hr: SIT.hr }], [.85, { hl: feet.hl, hr: [0, 7], fl: SIT.fl, fr: SIT.fr }], [1.1, { ...STAND, ...feet }],
], 1)
// front paws walk out, elbows down, a moment as a sphinx, then the hips tuck in, head sinks and the tail wraps round
const lieDown = pace([
  [0, { ...SIT, look: -90 }], [.25, { fl: SIT.fl, head: [37, 57] }], [.45, { fl: [42, 7], fr: SIT.fr, chest: SIT.chest, hip: SIT.hip, mid: SIT.mid }], [.65, { fl: [52, 3] }], [.8, { fr: [40, 7] }], [1, { fr: [48, 3], hl: SIT.hl, hr: SIT.hr }],
  [1.5, { chest: [30, 15, 11.5], mid: SPHINX.mid, head: [45, 32], hip: [-10, 14, 14.5] }], [1.8, { ...SPHINX, look: -90 }], [2.7, { ...SPHINX, look: -60 }],
  [3.4, { hip: CURL.hip, mid: CURL.mid, hl: CURL.hl, hr: CURL.hr, chest: SPHINX.chest, head: [43, 27] }], [3.9, { look: 0 }], [4.3, { ...CURL, look: 0 }],
], .6, 1.8)
// head up, look about, paws reach out, bottom rises into the stretch, then step forward out of it
const wakeUp = feet => [
  [0, { ...CURL, look: 0 }], [.6, { head: [41, 24], chest: CURL.chest }], [1.3, { head: [41, 25], look: 0, tail: CURL.tail, hip: CURL.hip, mid: CURL.mid, hl: CURL.hl, hr: CURL.hr, fl: CURL.fl, fr: CURL.fr }],
  [1.9, { ...SPHINX, look: -60 }], [2.3, { fl: BOWED.fl, fr: SPHINX.fr, hip: SPHINX.hip, mid: SPHINX.mid, hl: SPHINX.hl, hr: SPHINX.hr, hock: 1 }], [2.5, { fr: BOWED.fr }],
  [3.3, { ...BOWED, look: -60 }], [4, { chest: [32, 12.5, 10], head: [48, 29], hip: [-13, 38, 11], fl: [59, 3], fr: [55, 3] }], [4.9, { ...BOWED, look: -90 }],
  [5.8, { ...ahead(STAND, 24), ...ahead(feet, 24) }],
]
// A walking turn: the head leads, the inside front paw opens the way, the outside one crosses over, and the hips follow.
// Every paw has its own heading (yfl...), which changes only while that paw is in the air, so planted paws stay put.
const TURN = 1.8
const turnRound = (from, to, a, b, d = TURN) => {
  const k = d / 1.55, go = q => from + (to - from) * q, inner = (Math.sign(to - from) < 0) === (from > 0) ? 'r' : 'l', outer = inner === 'r' ? 'l' : 'r', wide = Math.abs(to - from) > 90
  const paw = (id, x, steps) => { // steps: [lifts, lands, how far round]
    const keys = [[0, { [id]: a[id], ['y' + id]: from }], [.1, { [id]: [a[id][0], 3] }]]; let q0 = 0, x0 = a[id][0]
    ;(wide ? steps : [[steps[0][0], steps[0][1], 1]]).forEach(([up, down, q]) => {
      const x1 = q === 1 ? b[id][0] : x
      keys.push([up, { [id]: [x0, 3], ['y' + id]: go(q0) }], [(up + down) / 2, { [id]: [(x0 + x1) / 2, 9] }], [down, { [id]: [x1, 3], ['y' + id]: go(q) }]); q0 = q; x0 = x1
    })
    return [...keys, [1.45, { [id]: [x0, 3] }], [1.55, { [id]: b[id] }]]
  }
  return pace([
    [0, { ...STAND, ...a, ...facing(from) }], [.05, { look: from }], [.2, { front: from, chest: [28, 36, 11], hip: [-27, 35.5, 11], head: [50, 55] }], [.4, { rear: from }], [.6, { tail: [158, 134, 114, 102, 114] }],
    [.75, { chest: [24, 34.5, 11], head: [42, 56], hip: [-24, 35, 11] }], [1, { look: to }], [1.1, { front: to, tail: [158, 134, 114, 102, 114] }], [1.4, { rear: to }], [1.55, { ...STAND, ...facing(to) }],
    ...paw('f' + inner, 26, [[.12, .4, .35], [.74, 1, 1]]), ...paw('f' + outer, 27, [[.42, .72, .65], [1.02, 1.28, 1]]),
    ...paw('h' + inner, -23, [[.48, .76, .4], [1, 1.24, 1]]), ...paw('h' + outer, -22, [[.78, 1.02, .7], [1.24, 1.45, 1]]),
  ], k)
}
const gather = (pose, t = .8) => [[0, pose], [t * .7, { ...CROUCH, hip: [-22, 16, 12], look: 90 }], [t, CROUCH]] // weight back, ready to spring
const tilt = (pose, deg, keep = []) => { const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)), turn = (a, h, oh) => [a * c - (h - oh) * s, a * s + (h - oh) * c + oh]; return Object.fromEntries(Object.entries(pose).map(([k, v]) => [k, keep.includes(k) ? v : k === 'tail' ? v.map(d => d + deg) : k === 'tb' ? turn(...v, 0) : ['hip', 'mid', 'chest', 'head', 'fl', 'fr', 'hl', 'hr'].includes(k) ? [...turn(v[0], v[1], 32), ...v.slice(2)] : v])) }
const PUSH = { hip: [-20, 27, 11.5], mid: [3, 32, 10.5], chest: [28, 38, 10.5], head: [50, 54], tb: [-8, 1], hock: .1, tail: [190, 196, 190, 178, 165], fl: [46, 18], fr: [42, 15], hl: [-30, 3], hr: [-33, 3] }
const STRETCH = { hip: [-29, 32, 10.5], mid: [0, 34, 10], chest: [30, 35, 10.5], head: [53, 46], tb: [-8, 2], hock: 0, tail: [184, 180, 174, 168, 162], fl: [57, 27], fr: [53, 23], hl: [-54, 19], hr: [-50, 16] }
const REACH_DOWN = { hip: [-24, 34, 11], mid: [2, 36, 10.5], chest: [28, 34, 10.5], head: [50, 44], tb: [-7, 5], hock: .2, tail: [165, 155, 145, 135, 128], fl: [42, 8], fr: [37, 9], hl: [-34, 12], hr: [-30, 11] }
const LANDED = { hip: [-22, 37, 11], mid: [3, 31, 11], chest: [25, 24, 10.5], head: [44, 33], tb: [-7, 6], hock: .1, tail: [135, 120, 105, 92, 80], fl: [35, 3], fr: [31, 3], hl: [-27, 15], hr: [-23, 13] }
const TUCK = { hip: [-16, 27, 12], mid: [2, 31, 11], chest: [24, 33, 10.5], head: [42, 49], tb: [-9, 0], hock: .5, tail: [215, 222, 216, 200, 180], fl: [38, 10], fr: [34, 9], hl: [-8, 8], hr: [-12, 7] }
const hindLand = [[0, LANDED], [.12, { hl: [-10, 3], chest: [24, 23, 10.5], fl: LANDED.fl, fr: LANDED.fr }], [.17, { hr: [-13, 3] }], [.26, { hip: [-21, 23, 12], mid: [1, 25, 11], head: [43, 38], hock: .5 }]] // back paws swing in under him
const CLIPS = {
  jump: (t0, d, mood, [, , , y0, , y1]) => [[0, { ...CROUCH, ...facing(90), air: 1, dangle: 1 }], ...(y1 < y0
    ? [[.16, tilt(PUSH, 18, ['hl', 'hr'])], [.4, tilt(STRETCH, 50)], [.64, tilt(TUCK, 32)], [.8, tilt(TUCK, 10)], [d, CROUCH]]
    : [[.13, PUSH], [.32, tilt(STRETCH, 4)], [.6, tilt(REACH_DOWN, y1 - y0 > 150 ? -34 : -18)], [d, LANDED]])],
  perch: (t0, d, mood) => [[0, { ...LOUNGE, ...facing(90), dangle: 1, wag: 1 }], ...looks(mood === 'sunny' ? [[0, 0], [2, 30], [4, 60], [6, 90], [13.6, 60], [15, 0], [21, 60], [23.5, 0]] : [[0, 0], [6, 60], [10, 0], [17, 90], [21, 0]]),
    // on sunny days a butterfly tickles his nose: head tips back... and achoo
    ...(mood === 'sunny' ? [[-1, LOUNGE.head], [-.3, [28, 44]], [-.1, [28, 44.5]], [.1, [38, 36]], [.4, [37, 36.5]], [1, LOUNGE.head]].map(([t, head]) => [VISIT.sneeze + t, { head }]) : []), [d - 1.2, { ...LOUNGE, wag: 1, look: 0 }], ...shift(d - .9, gather({ ...LOUNGE, wag: 0, look: 90 }, .9)), [d, { ...facing(90) }],
    { face: [[3, 'blink'], [3.2], ...(mood === 'sunny' ? [[9.9, 'tickle'], [VISIT.sneeze, 'achoo'], [11, 'tickle'], [11.3], [16, 'happy'], [18]] : [[12, 'happy'], [14]]), [19, 'blink'], [19.2]] }],
  settle: () => [...hindLand, [0, { ...facing(90), dangle: 1, wag: 0 }], [.55, { chest: [21, 19, 11.5], fr: LANDED.fr, fl: [38, 7] }], [.8, { fl: LOUNGE.fl }], [1, { fr: LOUNGE.fr }], [1.1, { hip: LOUNGE.hip, mid: LOUNGE.mid, look: 90 }], [1.5, { ...LOUNGE, look: 0 }], [1.8, { ...LOUNGE, wag: 1, ...facing(90), look: 0 }]],
  deskLand: (t0, d) => [...hindLand, [0, { ...facing(90) }], [.55, { ...STAND, ...gait(t0, 1), ...facing(90) }], ...shift(.6, turnRound(90, -90, gait(t0, 1), gait(t0 + d, -1)))],
  deskLife: (t0, d, mood) => [[0, { ...facing(-90) }], ...sitDown(gait(t0, -1), -90), ...shift(2.3, looks([[0, -90], [0, 0], [4, -60], [6, 0]])), [2, { wag: 0 }], [3, { wag: 1 }], [11, { wag: 1 }], [12, { ...SIT, wag: 0, look: 0 }], [14.1, { ...SIT, look: 0 }], ...shift(14.5, lieDown), [38.8, CURL], ...shift(38.8, wakeUp(gait(t0 + d, -1))), [d, { front: -90, rear: -90 }],
    { face: [[5, 'blink'], [5.2], ...(mood === 'wet' ? [[2.8, 'annoyed'], [6.2], [8.8, 'annoyed'], [11.8]] : [[8.8, 'happy'], [10.6]]), [12, 'yawn'], [14], [17.9, 'blink'], [18.8, 'sleep'], [39.1, 'blink'], [39.5], [42.3, 'happy'], [43.5]] }],
  peek: (t0, d, mood) => [...sitDown(gait(t0, 1), 90), [0, { front: 90, rear: 90 }], ...shift(1.1, looks([[0, 90], [0, 0], [1.5, 30]])), ...shift(d - .8, gather({ ...SIT, look: 90 })), [d, facing(90)], { face: [[2, 'blink'], [2.2], ...(mood === 'wet' ? [[2.3, 'annoyed'], [2.9]] : [])] }],
  deskTurn: (t0, d) => turnRound(-90, 90, gait(t0, -1), gait(t0 + d, 1)),
  sillLand: (t0, d, mood) => [[0, { ...CROUCH, ...facing(90) }], [.5, { ...STAND, ...gait(t0, 1), ...facing(90) }], ...shift(.6, turnRound(90, -90, gait(t0, 1), gait(t0, -1))), ...shift(2.4, sitDown(gait(t0, -1), -90)), [3.5, { wag: 0 }], ...shift(4.6, looks([[0, -90], [0, 0], [3.6, -90]])), [5, { wag: 1 }], [7.5, { wag: 1 }], [8.4, { wag: 0, ...SIT }], ...shift(d - 1.1, standUp(gait(t0 + d, -1), -90)), [d, facing(-90)],
    { face: mood === 'wet' ? [[4.6, 'annoyed'], [7.6]] : [[5.4, 'happy'], [7]] }],
  sillLife: (t0, d) => [[0, { ...STAND, ...gait(t0, -1), ...facing(-90) }], ...turnRound(-90, -180, gait(t0, -1), gait(t0, -1), 1.3), ...shift(1.3, sitDown(gait(t0, -1), -180)).slice(1).map(([t, { tail, ...v }]) => [t, v]), [1.6, { tail: [175, 200, 220, 230, 235] }], [1.7, { dangle: 1 }], [2.9, { tail: [200, 262, 268, 272, 275], wag: 0 }], [4, { wag: 1 }],
    ...shift(4, looks([[0, -180], [3, -150], [6, -180], [9, 150], [11.5, 180]]).map(([t, v]) => [t, { look: v.look > 0 ? v.look - 360 : v.look }])), [18, { wag: 1, look: -180 }], [19, { ...SIT, tail: [200, 262, 268, 272, 275], wag: 0, look: -180, front: -180, rear: -180 }],
    [19.9, { dangle: 1 }], [20.5, { dangle: 0 }], [19.5, { look: -90 }], [19.9, { front: -90, yhl: -180, yhr: -180 }], [20.4, { rear: -90, yhl: -90, yhr: -90, ...SIT, look: -90 }],
    [19.5, { yfl: -180, yfr: -180, fl: SIT.fl, fr: SIT.fr }], [19.65, { fl: [30, 8] }], [19.8, { yfl: -90, fl: SIT.fl, fr: SIT.fr, yfr: -180 }], [19.95, { fr: [28, 8] }], [20.1, { yfr: -90, fr: SIT.fr }], [20.8, { look: 0 }], [23.2, { ...SIT, look: 0 }], ...shift(23.6, lieDown), [43.9, CURL], ...shift(43.9, wakeUp(gait(t0 + d, -1))), [d, { front: -90, rear: -90 }],
    { face: [[21, 'yawn'], [23], [27, 'blink'], [27.9, 'sleep'], [44.2, 'blink'], [44.6], [47.4, 'happy'], [48.6]] }],
  sillTurn: (t0, d) => [...turnRound(-90, 90, gait(t0, -1), gait(t0, 1)), ...shift(1.9, gather({ ...STAND, ...gait(t0, 1), ...facing(90) })), [d, facing(90)]],
}
export const NAPS = { deskLife: [12, 18.8, 38.8], sillLife: [21, 27.9, 43.9] } // [yawn starts, asleep, wakes]

// A clip at time t -> every part's position
const lerp = (a, b, q) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * q) : a + (b - a) * q
function tracks(keys) {
  const out = {}
  keys.filter(Array.isArray).map((k, i) => [...k, i]).sort((a, b) => a[0] - b[0] || a[2] - b[2]).forEach(([t, parts]) => { for (const [k, v] of Object.entries(parts)) { const tr = out[k] ??= []; if (tr.length && t - tr.at(-1)[0] < 1e-6) tr.pop(); tr.push([t, v]) } })
  return out
}
const along = (track, t) => {
  let i = track.length - 1; while (i > 0 && track[i][0] > t + 1e-6) i--
  const [a, v] = track[i], n = track[i + 1]; if (!n || t <= a) return v
  const h = n[0] - a, u = (t - a) / h, of = (j, c) => c < 0 ? track[j][1] : track[j][1][c]
  const speed = (j, c) => { if (!j || j === track.length - 1) return 0; const p = (of(j, c) - of(j - 1, c)) / (track[j][0] - track[j - 1][0]), q = (of(j + 1, c) - of(j, c)) / (track[j + 1][0] - track[j][0]); return p * q <= 0 ? 0 : 2 * p * q / (p + q) }
  const at = c => of(i, c) * (1 + 2 * u) * (1 - u) ** 2 + speed(i, c) * h * u * (1 - u) ** 2 + of(i + 1, c) * u * u * (3 - 2 * u) + speed(i + 1, c) * h * u * u * (u - 1)
  return Array.isArray(v) ? v.map((_, c) => at(c)) : at(-1)
}
function poseAt(T, t) {
  const p = Object.fromEntries(Object.entries(T).map(([k, tr]) => [k, along(tr, t)]))
  if (!p.air) for (const k of ['fl', 'fr', 'hl', 'hr']) {
    const i = T[k].findLastIndex(q => q[0] <= t + 1e-6), [a, v] = T[k][Math.max(i, 0)], n = T[k][i + 1]
    if (n && i >= 0) { const far = Math.abs(n[1][0] - v[0]); if (far > 1.5) p[k] = [p[k][0], p[k][1] + Math.sin(Math.PI * (t - a) / (n[0] - a)) * Math.min(5, 1 + far * .3)] }
  }
  const breath = p.air ? 0 : Math.round(Math.sin(Math.round(t * 5) / 5 * 2 * Math.PI / 9.6) * 1.2) * .7
  p.chest = [p.chest[0], p.chest[1] + breath, p.chest[2]]; p.mid = [p.mid[0], p.mid[1] + breath / 2, p.mid[2] + breath / 2]
  // each bit of the tail follows the one before it a moment later, and sways from the second joint on
  p.tail = p.tail.map((_, i) => along(T.tail, t - i * .06)[i] + (p.wag ?? 0) * (i && Math.sin(Math.round(t * 5) / 5 * 2 * Math.PI / 3.2 - i * .7) * i * 5))
  p.breath = breath
  const r = v => Array.isArray(v) ? v.map(r) : Math.round(v * 1000) / 1000 // float noise flips pixels on an edge: he would shimmer
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, r(v)]))
}
const rad = d => d * Math.PI / 180
// where the tail runs, root first, in the cat's own frame
const tailOf = p => { let a = p.hip[0] + p.tb[0], h = p.hip[1] + p.tb[1]; return [[p.hip[0] + p.tb[0] * .4, p.hip[1] + p.tb[1] * .4], [a, h], ...p.tail.map(d => { a += Math.cos(rad(d)) * 10.5; h += Math.sin(rad(d)) * 10.5; if (!p.dangle && !p.air) h = Math.max(h, 3.8); return [a, h] })] }
const blend = (a, b, q) => '#' + [1, 3, 5].map(i => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), Math.round(q * 5) / 5)).toString(16).padStart(2, '0')).join('') // in a few steps, to keep few colours
const floor2 = (t, fh) => fh < 0 ? t : (x, y) => y < .1 && t(x, y)
const drawn = new Map(), once = (key, draw) => { const k = JSON.stringify(key, (_, v) => typeof v === 'number' ? +v.toFixed(1) : v); if (!drawn.has(k)) drawn.set(k, draw()); return drawn.get(k) }
function drawBody(p, face, scale = 1) {
  const at = ([a, h], yaw, s = 0, leg = false) => [a * Math.sin(rad(yaw)) + s * Math.cos(rad(yaw)), -h + .15 * a * Math.cos(rad(yaw)) - (leg ? .5 * s * Math.sin(rad(yaw)) + 3.5 * Math.abs(Math.sin(rad(yaw))) : 0)]
  const midYaw = (p.front + p.rear) / 2, side = Math.abs(Math.sin(rad(midYaw))), floor = t => p.air ? t : (x, y) => y < .1 && t(x, y)
  const hip = at(p.hip, p.rear), mid = at(p.mid, midYaw), chest = at(p.chest, p.front), head0 = at(p.head, p.front)
  const legs = [['fl', 7, false], ['fr', -7, false], ['hl', 7, true], ['hr', -7, true]].map(([k, s, hind]) => {
    const yaw = hind ? p.rear : p.front, [fa, fh] = p[k], from = hind ? p.hip : p.chest, turned = s * Math.sin(rad(yaw)), z = (hind ? -7 : 7) * Math.cos(rad(yaw)) - turned, dark = Math.max(0, turned / 7)
    const top = [from[0] + (hind ? 1 : 2), -from[1] + (hind ? 0 : 3)], ankle = hind ? [fa - lerp(7, 12, p.hock), -fh - lerp(9, 1.5, p.hock)] : [fa - 1, -fh - lerp(5, 1, Math.max(0, Math.min(1, (30 - from[1]) / 14)))]
    const knee = hind ? elbow(top, ankle, 14, 15, 1) : elbow(top, ankle, 14.5, 16, -1); if (!p.air) knee[1] = Math.max(Math.min(knee[1], fh < 0 ? 9 : -3.5), 4 - from[1]) // never below the floor or above his back
    const own = p['y' + k] ?? yaw, q = ([a, y], r, dir = yaw) => [...at([a, -y], dir, s * (1 + (1 - side) * p.hock * (hind ? .5 : 0)), !(hind && y < -3 && p.hock > .7)), r], c = blend(FURS.fur, FURS.far, dark), pad = blend(FURS.hi, FURS.far, dark)
    const foot = [fa, -fh], thigh = hind ? lerp(8.5, 11, p.hock) - 3 * dark * (1 - p.hock) : 6.5 - dark
    return { z, parts: [[floor2(cap(q(top, thigh), q(knee, hind ? lerp(5.2, 8, p.hock) : 4.6, (yaw + own) / 2)), p.air ? -1 : fh), c, hind && p.hock > .7 && z > 0], [floor2(cap(q(knee, hind ? 4.6 : 4.2, (yaw + own) / 2), q(ankle, 3.2, own)), p.air ? -1 : fh), c], [cap(q(ankle, 3.1, own), q(foot, 3, own)), c], [cap(q(foot, 3, own), q([fa + 4, -fh], 2.8, own)), pad]] }
  }).sort((a, b) => a.z - b.z)
  const trunk = floor(cap([...hip, p.hip[2] * scale], [...mid, p.mid[2] * scale], [...chest, p.chest[2]])), neck = cap([...chest, 9], [head0[0] - Math.sin(rad(p.front)) * 4, head0[1] + 6, 8])
  const pts = tailOf(p).map(q => at(q, p.rear)), line = pts.map(([x, y], i) => [x, y, 5 - i * .28]), root = cap(...line.slice(0, 3)), before = Math.cos(rad(p.rear)) < -.6 || p.tail[2] > 300
  const [hx, hy] = head0, look = Math.round(p.look / 30) * 30, yaw = look < -180 ? look + 360 : look, m = yaw < 0 ? -1 : 1
  const neckY = chest[1] + (p.breath ?? 0), bx = chest[0] + (hx - chest[0]) * .3 + Math.sin(rad(p.front)) * 5, by = Math.max(hy + 15, neckY + (hy - neckY) * .3), prof = Math.abs(yaw) === 90
  return [
    [before ? 3 : 0, once(['tail', line, before, hip, mid, chest, p.hip[2], scale], () => pixels([[cap(...line), 'body']], { skip: before ? cap(...line.slice(0, 2)) : trunk }))],
    [1, once(['body', p.hip, p.mid, p.chest, p.head, p.front, p.rear, p.hock, p.fl, p.fr, p.hl, p.hr, p.yfl, p.yfr, p.yhl, p.yhr, scale, before || line.slice(0, 3)], () => pixels([...legs.filter(l => l.z < 0).flatMap(l => l.parts), [trunk, 'body'], [neck, 'fur'], ...legs.filter(l => l.z >= 0).flatMap(l => l.parts)], { skip: before ? undefined : root }))], // no line between tail and body
    [2, headAt(yaw, hx, hy, SNEEZE.includes(face) ? face : Math.abs(yaw) > 30 && face !== 'sleep' ? undefined : face && Math.abs(yaw) <= 30 ? face : undefined, p.head[1] < 23 ? null : prof ? [bx - hx + m * 5, by - hy - 19] : [bx - hx, by - hy - 16])],
  ]
}
const BEHIND = 551 // standing here he is behind the monitor, and his paws are behind the base of its stand
export const ROUTINE = [
  ['perch', 26.5, 470, 337],
  ['jump', .9, 470, 337, 650, 598],
  ['deskLand', 2.4, 650, 598],
  ['walk', 8.85, 650, 598, 130.500, 598],
  ['deskLife', 44.6, 130.500, 598, 106.500, 598], // sits, yawns, sleeps, stretches
  ['deskTurn', 1.8, 106.500, 598],
  ['climb', 3.3, 106.500, 598, 300.200, BEHIND], // round to the back of the desk
  ['walk', 4.45, 300.200, BEHIND, 561.400, BEHIND], // every other trip he puts the bow on back there
  ['peek', 4.2, 561.400, BEHIND], // half his face out the other side
  ['jump', .9, 561.400, BEHIND, 678.700, 272],
  ['sillLand', 10, 678.700, 272],
  ['walk', 8, 678.700, 272, 209.100, 272],
  ['sillLife', 49.7, 209.100, 272, 185.100, 272], // in front of the middle of the sea window
  ['sillTurn', 2.7, 185.100, 272],
  ['jump', .9, 185.100, 272, 470, 337],
  ['settle', 1.8, 470, 337],
]
export const loopSeconds = () => +ROUTINE.reduce((a, s) => a + s[1], 0).toFixed(3)

const TICK = .1
const ZZZ = [0, 1, 2].map(i => `<text class="zzz" style="animation-delay:-${i}s;font-size:${11 + i * 3}px" x="-22" y="-46">z</text>`).join('')
export const leap = ([, , x0, y0, x1, y1], u) => [x0 + (x1 - x0) * (y0 === BEHIND ? 1 - (1 - u) ** 2 : u), y0 + (y1 - y0) * u - 180 * u * (1 - u)].map(v => +v.toFixed(1))
function film(show, step, t0, mood) {
  const [name, secs, x0, y0, x1 = x0, y1 = y0] = step, keys = CLIPS[name](t0, secs, mood, step), T = tracks(keys), faces = keys.find(k => k.face)?.face ?? []
  let x = x0, y = y0; const back = y0 === BEHIND
  const r = v => +v.toFixed(3)
  for (let t = 0; t < secs - 1e-6;) {
    const p0 = poseAt(T, t), p1 = poseAt(T, t + TICK), dt = name === 'jump' ? .03 : Math.min(secs - t, Math.abs(p1.front - p0.front) + Math.abs(p1.rear - p0.rear) > .5 ? TICK / 2 : TICK) // quick turns get twice the frames
    const p = poseAt(T, t + dt / 2), face = faces.findLast(f => f[0] <= t + dt / 2)?.[1], a = r(t0 + t), b = r(t0 + t + dt), breath = face === 'sleep' && Math.floor(t / 4.8) % 2
    const mid = Math.round((p.hip[0] * Math.sin(rad(p.rear)) + p.chest[0] * Math.sin(rad(p.front))) / 4) * 2, wide = Math.round(Math.abs(p.hip[0] * Math.sin(rad(p.rear)) - p.chest[0] * Math.sin(rad(p.front))) / 4) * 2 + 22
    const u = (t + dt / 2) / secs; if (p0.air) { [x, y] = leap(step, u) } 
    show(`${p0.air ? '' : shade(wide, mid)}<g class="px">${drawBody(p, face, breath ? 1.06 : 1).sort((a, b) => a[0] - b[0]).map(l => `<g>${l[1]}</g>`).join('')}</g>${face === 'sleep' ? ZZZ : ''}`, a, b, x, y, back)
    t = r(t + dt)
  }
}
// where his body parts are at time t of the loop, for the tests
export function bodyAt(t, mood = '') {
  let t0 = 0
  for (const step of ROUTINE) { const [name, secs, x, y] = step; if (CLIPS[name] && t >= t0 && t < t0 + secs) { const T = memo[name + t0 + mood] ??= tracks(CLIPS[name](t0, secs, mood, step)), p = poseAt(T, t - t0); return { name, x, y, p, tail: tailOf(p) } } t0 += secs }
}
const memo = {}
export const startOf = name => ROUTINE.slice(0, ROUTINE.findIndex(r => r[0] === name)).reduce((a, r) => a + r[1], 0)
// where a butterfly sits on his nose, in profile looking right
export const noseAt = t => { const { x, y, p } = bodyAt(t, 'sunny'); return [x + snap(p.head[0]) + 19, y - snap(p.head[1]) - 8].map(v => +v.toFixed(1)) }
export { drawBody }
const cats = {}
export const cat = mood => cats[mood] ??= drawCat(mood)
function drawCat(mood) {
  const total = loopSeconds(), shots = new Map(), r = v => +v.toFixed(3) // drawing and place -> when it shows
  const show = (svg, a, b, x, y, back, dir = 1) => { const k = `${back}|${x} ${y}|${dir}|${svg}`, s = shots.get(k) ?? { svg, at: `translate(${x} ${y})${dir < 0 ? ' scale(-1 1)' : ''}`, back, wins: [] }, last = s.wins.at(-1); if (last && last[1] === a) last[1] = b; else s.wins.push([a, b]); shots.set(k, s) }
  let t = 0, swap = 0
  for (const step of ROUTINE) {
    const [pose, secs, x0, y0, x1 = x0, y1 = y0] = step
    if (CLIPS[pose]) film(show, step, t, mood)
    else {
      const n = Math.round(secs / FRAME), back = y0 === BEHIND || y1 === BEHIND
      for (let i = 0; i < n; i++) { const now = t + i * FRAME, beat = Math.round(now / FRAME) % Math.round(STEP / FRAME), rise = pose === 'climb' ? +((y0 - y1) / Math.abs(x1 - x0)).toFixed(3) : 0
        show(once(['stride', beat, rise], () => stride((beat + .5) * FRAME, rise)), r(now), r(now + FRAME), +(x0 + (x1 - x0) * i / n).toFixed(1), +(y0 + (y1 - y0) * i / n).toFixed(1), back, x1 < x0 ? -1 : 1) }
      if (pose === 'walk' && back) swap = t + secs / 2
    }
    t += secs
  }
  // One element per moment of the whole cat, switched with plain visibility. Parts that animate separately (or fade) become
  // browser layers of their own, and those can slip a frame: his head would blink out. Repeated artwork is stored once.
  const art = new Map(), times = new Map(), name = (map, k, prefix) => map.get(k) ?? (map.set(k, prefix + map.size), map.get(k)), pc = v => +(v / total * 100).toFixed(4)
  let css = '', svg = '', behind = ''
  for (const { svg: drawing, at, back, wins } of shots.values()) {
    const from0 = wins[0][0] === 0, kf = `${from0 ? '' : '0%{visibility:hidden}'}${wins.map((w, i) => `${pc(w[0])}%{visibility:visible}${pc(w[1]) < 100 && wins[i + 1]?.[0] !== w[1] ? `${pc(w[1])}%{visibility:hidden}` : ''}`).join('')}`
    if (!times.has(kf)) { const d = name(times, kf, 'd'); css += `@keyframes ${d}{${kf}}.${d}{visibility:${from0 ? 'visible' : 'hidden'};animation:${d} ${total}s step-end infinite}` }
    const g = `<g class="${times.get(kf)}" transform="${at}">${drawing.replace(/<path stroke.*?(?=<(?!path))/gs, d => `<use href="#${name(art, d, 'a')}"/>`)}</g>`
    if (back) behind += g; else svg += g
  }
  const half = (swap / total * 50).toFixed(3)
  css += `@keyframes bow{0%{--bow:0}${half}%{--bow:1}${(+half + 50).toFixed(3)}%,100%{--bow:0}}.cat{--bow:0;animation:bow ${total * 2}s step-end infinite}.bow{opacity:var(--bow)}`
  return { css, svg: `<defs>${[...art].map(([d, id]) => `<g id="${id}">${d}</g>`).join('')}</defs><g class="cat">${svg}</g>`, behind: `<g class="cat">${behind}</g>` }
}

// ---------- keyboard: the keys under the cat's paws really go down ----------
const KEYS = [
  [['esc'], ...'1234567890-='].concat([['⌫', 2]]),
  [['tab', 1.5], ...'QWERTYUIOP[]', ['\\', 1.5]],
  [['caps', 1.75], ...'ASDFGHJKL;\'', ['enter', 2.25]],
  [['shift', 2.25], ...'ZXCVBNM,./', ['shift', 2.75]],
  [['ctrl', 1.25], ['❖', 1.25], ['alt', 1.25], ['', 6.25], ['alt', 1.25], ['fn', 1.25], ['<', 1.25], ['>', 1.25]],
].map((row, r) => { let u = 0; const left = 292 - r * 1.5, unit = (256 + r * 3) / 15; return row.map(k => { const [label, w] = Array.isArray(k) ? [k[0], k[1] ?? 1] : [k, 1]; const key = { label, x: left + u * unit, w: w * unit, y: 576 + r * 8.4 }; u += w; return key }) })

// Where a paw is at time t while crossing the desk: { x, y, down }, or null
export function pawAt(leg, t) {
  let t0 = 0
  for (const [pose, secs, x0, y0, x1] of ROUTINE) {
    if (pose === 'walk' && y0 === 598 && t >= t0 - 1e-6 && t < t0 + secs - 1e-6) {
      const tick = Math.floor((t - t0) / FRAME + 1e-6), now = t0 + tick * FRAME, paw = joints(leg, now + FRAME / 2)
      return { x: x0 + (x1 - x0) * tick * FRAME / secs + Math.sign(x1 - x0) * (paw.px + 1.5), y: y0 - (leg[2] ? FAR : 0) - 1, down: paw.down }
    }
    t0 += secs
  }
  return null
}
const keyUnder = (x, y) => { const row = Math.floor((y - KEYS[0][0].y) / 8.4), col = KEYS[row]?.findIndex(q => x >= q.x && x < q.x + q.w) ?? -1; return col < 0 ? null : `${row}-${col}` }

// Every landing on the keyboard -> { 'row-col': [seconds...] }, on the same tick the paw touches down
export function presses() {
  const hits = {}
  for (const leg of LEGS) for (let k = 1; k * STEP - leg[1] < loopSeconds(); k++) {
    const land = +(k * STEP - leg[1]).toFixed(3), paw = pawAt(leg, land), key = paw && keyUnder(paw.x, paw.y)
    if (key) (hits[key] ??= []).push(land)
  }
  return hits
}
export const HOLD = STEP * PLANTED

const holds = times => times.reduce((a, t) => { const last = a.at(-1); if (last && t < last[1] + .07) last[1] = t + HOLD; else a.push([t, t + HOLD]); return a }, [])

function keyboard() {
  const total = loopSeconds(), hits = presses(), pc = t => (t / total * 100).toFixed(3)
  let css = '', caps = '', pops = '', n = 0
  KEYS.forEach((row, r) => row.forEach((k, c) => {
    const down = hits[`${r}-${c}`]?.sort((a, b) => a - b), id = `k${r}-${c}`
    if (down) {
      css += `@keyframes ${id}{0%{transform:none;color:#2c313e}${holds(down).map(([t, end]) => `${pc(t - .002)}%{transform:none;color:#2c313e}${pc(t)}%,${pc(end)}%{transform:translateY(2.2px);color:#a9d4ff}${pc(end + .06)}%{transform:none;color:#2c313e}`).join('')}100%{transform:none;color:#2c313e}}.${id}{animation:${id} ${total}s linear infinite}`
      if (n++ % 4 === 0) {
        const t = down[0], p = `p${id}`
        css += `@keyframes ${p}{0%,${pc(t - .002)}%{opacity:0;transform:none}${pc(t)}%{opacity:1;transform:none}${pc(t + .9)}%,100%{opacity:0;transform:translate(8px,-16px)}}.${p}{opacity:0;animation:${p} ${total}s linear infinite}`
        pops += `<text class="pop ${p}" x="${(k.x + 14).toFixed(0)}" y="${k.y - 3}">${n % 8 === 1 ? 'click' : 'clack'}</text>`
      }
    }
    const x = (k.x + .7).toFixed(1), w = k.w - 1.4
    caps += `<g class="key ${id}"><rect x="${x}" y="${(k.y + 1.2).toFixed(1)}" width="${w.toFixed(1)}" height="6.400" rx="1.400" fill="#12141b"/><rect x="${(k.x + 1.5).toFixed(1)}" y="${(k.y + .3).toFixed(1)}" width="${(w - 1.6).toFixed(1)}" height="5.300" rx="1.200" fill="currentColor"/>${k.label && `<text x="${(k.x + k.w / 2).toFixed(1)}" y="${(k.y + 4.6).toFixed(1)}">${esc(k.label)}</text>`}</g>`
  }))
  const svg = `<path d="M288 570H552Q555 570 556 573L562 618Q562 623 557 623H283Q278 623 278 618L284 573Q285 570 288 570z" fill="#0a0b0f"/><path d="M288 571H552" stroke="#4a5164" stroke-width="1.200"/>
<g clip-path="url(#keys)"><rect class="wave" x="-46" y="573" width="860" height="47" fill="url(#led)"/></g>${caps}`
  return { css, svg, pops }
}

// ---------- the mess he types: the keys he really hit, then an error, then back to the commits ----------
export function typing() {
  const total = loopSeconds(), pc = t => (t / total * 100).toFixed(3)
  const hits = Object.entries(presses()).flatMap(([id, ts]) => ts.map(t => [t, id])).sort((a, b) => a[0] - b[0])
  const COLS = 40, start = hits[0][0], crash = hits.at(-1)[0] + .5, clear = crash + 3.5
  const show = (name, from) => `@keyframes ${name}{0%{opacity:0}${pc(from)}%{opacity:1}${pc(clear)}%,100%{opacity:0}}.${name}{opacity:0;animation:${name} ${total}s step-end infinite}`
  const r = seeded(41), letters = KEYS.flat().filter(k => k.label.length === 1 && !'❖⌫<>'.includes(k.label)), mid = k => k.x + k.w / 2
  let css = show('mess', start) + show('oops', crash), svg = '', typed = '', caps = false
  hits.forEach(([t, id], i) => {
    const [row0, col0] = id.split('-'), key = KEYS[row0][col0]
    if (/caps|shift/.test(key.label)) caps = !caps
    const near = letters.filter(k => Math.abs(k.y - key.y) < 9).sort((a, b) => Math.abs(mid(a) - mid(key)) - Math.abs(mid(b) - mid(key))).slice(0, 7)
    const chunk = Array.from({ length: 2 + Math.floor(r() * 3) }, () => near.splice(Math.floor(r() * near.length), 1)[0].label).join('')[caps ? 'toUpperCase' : 'toLowerCase']()
    const col = typed.length % COLS, row = Math.floor(typed.length / COLS), fit = chunk.slice(0, COLS - col)
    css += show(`t${i}`, t)
    svg += `<text class="t${i}" x="${(272 + (col + 2) * 7.2).toFixed(1)}" y="${390 + row * 17}" fill="#7dff9a">${esc(fit)}</text>`
    typed += fit
  })
  const line = (y, fill, s) => `<text x="272" y="${y}" fill="${fill}">${esc(s)}</text>`
  svg = `<g class="mess"><rect x="255" y="368" width="330" height="148" fill="#07090d"/>${line(390, '#f7cf4d', '$')}${svg}</g>`
    + `<g class="oops"><rect x="255" y="368" width="330" height="148" fill="#2a0a10"/><rect x="255" y="380" width="330" height="22" fill="#d9364a"/>${line(395, '#fff', 'ERROR: cat detected on keyboard')}`
    + line(424, '#ff9aa6', `${typed.slice(0, 14)}: command not found`) + line(443, '#ff9aa6', 'exit code 9 (lives remaining)') + line(470, '#cfd8ea', 'restoring session...') + '</g>'
  return { css, svg, typed, start, crash, clear }
}

// ---------- screen ----------
function screen(commits) {
  if (!commits.length) return '<text x="272" y="398" fill="#8fa3c4">no public commits yet</text>'
  const rows = [...commits]
  while (rows.length < 5) rows.push(...commits) // enough to fill the screen
  const ROW = 42, h = rows.length * ROW
  const list = off => rows.map((c, i) => {
    const y = 368 + off + i * ROW
    const date = new Date(c.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Jerusalem' })
    return `<text x="272" y="${y + 17}"><tspan fill="#f7cf4d">${esc(c.sha)}</tspan><tspan fill="#7fd1ae" dx="8">${esc(cut(c.repo, 20))}</tspan><tspan fill="#8fa3c4" dx="8">${date}</tspan></text><text x="272" y="${y + 33}" fill="#eef2fb">${esc(cut(c.msg, 41))}</text>`
  }).join('')
  return `<style>@keyframes roll{from{transform:translateY(-${h}px)}to{transform:none}}.roll{animation:roll ${rows.length * 3}s linear infinite}</style><g class="roll">${list(0)}${list(h)}</g>`
}

// ---------- whole scene ----------
// All styles go in one block at the very end. While the file is still loading nothing is shown and no animation can start, so
// they all share one clock. Otherwise parts that load later run late, and for an instant there are two cats, or none.
export const render = scene => { let css = ''; const svg = draw(scene).replace(/<style>([^]*?)<\/style>/g, (_, c) => (css += c, '')); return svg.replace(/<\/svg>\s*$/, () => `<style>${css}#scene{display:inline}</style></svg>\n`) }
function draw({ weather, commits, user }) {
  const { kind, day, temp } = weather, c = cat(kind === 'rain' || kind === 'storm' ? 'wet' : day && kind === 'clear' ? 'sunny' : ''), dark = !day || kind === 'storm' || kind === 'rain'
  const label = { clear: day ? 'Sunny' : 'Clear night', cloudy: 'Partly cloudy', overcast: 'Cloudy', fog: 'Foggy', rain: 'Rainy', storm: 'Stormy' }[kind]
  const sky = SKY[kind][day ? 0 : 1]
  const [wall, wall2] = !day ? ['#474c78', '#33365a'] : dark ? ['#a9b5b0', '#8f9d99'] : ['#e3eadd', '#cbd8c8']
  const [wood, wood2, wood3] = day ? ['#c98d5a', '#a86f42', '#8d5a34'] : ['#a06c4a', '#7d5038', '#64402e']
  const sash = day ? ['#c9ae95', '#a88b73', '#7b614d'] : ['#8b7470', '#6b5757', '#463a42'], shade = day ? '#d5d6cf' : '#9fa2c2'
  const kb = keyboard(), mess = typing()
  const trim = day ? '#fbfaf5' : '#c9cbe0'
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">
<title>${esc(`Tel Aviv now: ${temp}°C, ${label}. A black cat roams a desk where ${user}'s recent commits scroll by.`)}</title>
<g id="scene" display="none"><style>
text{font:12px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.zzz{fill:#fff;opacity:0;font-weight:700;animation:zzz 3s linear infinite}
.px{transform:scale(${PX});shape-rendering:crispEdges}.shoot{opacity:0;animation:shoot 17s linear infinite}.surf{animation:surf 4s ease-in-out infinite alternate}.boat{animation:boat 40s ease-in-out infinite alternate}.key{color:#2c313e}.key text{font-size:4.600px;font-weight:700;fill:#cfe6ff;text-anchor:middle}.pop{font-size:11px;font-weight:700;fill:#fff;stroke:#1d3a78;stroke-width:2.500px;paint-order:stroke}
.gull{animation:gull 34s linear infinite}


.wave{animation:wave 5s linear infinite}.twinkle{animation:twinkle 4s ease-in-out infinite}.spin{animation:spin 50s linear infinite}
.cloud{animation:cloud 80s linear infinite}.drift{animation:drift 5s ease-in-out infinite alternate}
.palm{animation:palm 3s ease-in-out infinite alternate}.rain{animation:rain ${kind === 'storm' ? .45 : .7}s linear infinite}
.trickle{animation:trickle 11s ease-in infinite}.mist{animation:mist 12s ease-in-out infinite alternate}
.bolt{opacity:0;animation:bolt 7s linear infinite}.steam{animation:steam 3s ease-out infinite}
@keyframes zzz{0%{opacity:0;transform:none}25%{opacity:.9}100%{opacity:0;transform:translate(20px,-34px)}}
@keyframes shoot{0%,30%{opacity:0;transform:translate(640px,76px)}31%{opacity:1}35%{opacity:1}37%,100%{opacity:0;transform:translate(430px,161px)}}
@keyframes surf{to{transform:translateX(-5px)}}
@keyframes boat{to{transform:translateX(70px)}}
@keyframes gull{0%{transform:translate(150px,30px)}60%,100%{transform:translate(690px,-10px)}}
@keyframes wave{to{transform:translateX(240px)}}
@keyframes twinkle{50%{opacity:.2}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes cloud{from{transform:translateX(20px)}to{transform:translateX(690px)}}
@keyframes drift{to{transform:translateX(16px)}}
@keyframes palm{from{transform:rotate(-4deg)}to{transform:rotate(6deg)}}
@keyframes rain{from{transform:translate(0,-182px)}to{transform:translate(0,40px)}}
@keyframes trickle{0%,40%{transform:none}100%{transform:translateY(200px)}}
@keyframes mist{to{transform:translateX(50px)}}
@keyframes bolt{0%,60%,63%,66%,100%{opacity:0}61%,64%{opacity:1}}
@keyframes steam{0%{opacity:0;transform:none}40%{opacity:.6}100%{opacity:0;transform:translateY(-16px)}}
${c.css}${kb.css}${mess.css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<defs>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient>
<linearGradient id="wall" x2="0" y2="1"><stop stop-color="${wall}"/><stop offset="1" stop-color="${wall2}"/></linearGradient>
<radialGradient id="glow"><stop stop-color="#ffd98a" stop-opacity=".6"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
<clipPath id="room"><rect width="${W}" height="${H}" rx="16"/></clipPath>
<clipPath id="glass">${PANES.map(x => `<rect x="${x}" y="${TOP}" width="${PW}" height="${BOTTOM - TOP}"/>`).join('')}</clipPath>
<linearGradient id="depth" x2="0" y2="1"><stop stop-color="#0a2a55" stop-opacity=".3"/><stop offset=".55" stop-color="#0a2a55" stop-opacity="0"/><stop offset="1" stop-color="#9ff0e6" stop-opacity="${day ? .35 : .08}"/></linearGradient>
<linearGradient id="air" x2="0" y2="1"><stop stop-color="${sky[1]}" stop-opacity="0"/><stop offset=".62" stop-color="${sky[1]}" stop-opacity=".5"/><stop offset="1" stop-color="${sky[1]}" stop-opacity="0"/></linearGradient>
<clipPath id="crt"><rect x="255" y="368" width="330" height="148"/></clipPath>
<clipPath id="keys"><path d="M288 573H552L558 620H282z"/></clipPath>
<linearGradient id="led" gradientUnits="userSpaceOnUse" x1="-46" x2="194" y1="0" y2="0" spreadMethod="repeat"><stop stop-color="#1f7bff"/><stop offset=".35" stop-color="#4fa3ff"/><stop offset=".5" stop-color="#fff"/><stop offset=".65" stop-color="#4fa3ff"/><stop offset="1" stop-color="#1f7bff"/></linearGradient>
<linearGradient id="trail"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="haze" x2="0" y2="1"><stop stop-color="${sky[1]}" stop-opacity=".25"/><stop offset=".6" stop-color="${sky[1]}" stop-opacity=".8"/><stop offset="1" stop-color="${sky[1]}" stop-opacity=".45"/></linearGradient>
<linearGradient id="cone" x1="0" y1="0" x2=".5" y2="1"><stop stop-color="#ffe3a0" stop-opacity=".6"/><stop offset="1" stop-color="#ffd98a" stop-opacity=".08"/></linearGradient>
<radialGradient id="back"><stop stop-color="#6aa8ff" stop-opacity=".5"/><stop offset="1" stop-color="#6aa8ff" stop-opacity="0"/></radialGradient>
</defs>
<g clip-path="url(#room)">
<rect width="${W}" height="${H}" fill="url(#wall)"/>
<rect y="688" width="${W}" height="28" fill="${wood3}"/><rect y="676" width="${W}" height="12" fill="${trim}"/>

<rect x="94" y="22" width="652" height="256" fill="${trim}"/><rect x="84" y="10" width="672" height="13" rx="2" fill="${trim}"/><path d="M84 23H756M98 26V270M742 26V270" stroke="${shade}" stroke-width="1.500"/>
<g clip-path="url(#glass)"><g transform="translate(-84.700 -50.800) scale(1.2016)">${view(weather)}</g></g>
${sashes(trim, sash, shade)}
<rect x="80" y="264" width="680" height="16" rx="3" fill="${trim}"/><path d="M82 278.500H758" stroke="${shade}" stroke-width="2"/><rect x="92" y="280" width="656" height="6" fill="#000" opacity=".12"/>

${dark ? '<ellipse cx="420" cy="440" rx="290" ry="170" fill="url(#back)"/>' : ''}
<rect x="56" y="636" width="22" height="56" fill="${wood3}"/><rect x="762" y="636" width="22" height="56" fill="${wood3}"/>
<path d="M54 544H786L824 626H16z" fill="${wood}"/><path d="M47 560H793M36 584H804M25 608H815" stroke="${wood2}" stroke-width="1.200" opacity=".35"/><rect x="16" y="626" width="808" height="15" rx="3" fill="${wood2}"/>
${dark ? '<ellipse cx="170" cy="578" rx="118" ry="28" fill="url(#glow)"/><path d="M86 468L131 441L272 574Q172 612 68 574z" fill="url(#cone)"/>' : ''}
<path d="M280 563H606L618 625H264z" fill="#1d2029" stroke="#3a4052"/>

${c.behind}
<rect x="402" y="528" width="36" height="28" fill="#15171e"/><path d="M364 556Q364 551 372 551H468Q476 551 476 556V559H364z" fill="#2a2e3a"/>
<rect x="246" y="336" width="348" height="196" rx="8" fill="#1d2029"/><path d="M254 337H586" stroke="#565e74" stroke-width="1.500"/>
<rect x="255" y="346" width="330" height="170" rx="3" fill="#07090d"/><rect x="255" y="346" width="330" height="22" rx="3" fill="#161a23"/>
<circle cx="268" cy="357" r="3.500" fill="#ff6b5e"/><circle cx="279" cy="357" r="3.500" fill="#f7cf4d"/><circle cx="290" cy="357" r="3.500" fill="#5fcf80"/>
<text x="304" y="361" fill="#aeb8cc">${esc(cut(user, 24))} $ git log</text>
<g clip-path="url(#crt)">${screen(commits)}${mess.svg}</g>
<circle cx="420" cy="524.500" r="2" fill="#7db8ff"/>

${kb.svg}
<ellipse cx="587" cy="601" rx="16" ry="14" fill="#4d9dff" opacity=".28"/><path d="M576 598C576 588 581 585 587 585S598 588 598 598V604C598 612 594 616 587 616S576 612 576 604z" fill="#0d0e13" stroke="#454c60"/><path d="M587 585.500V597M576.500 598Q587 601 597.500 598" stroke="#454c60" fill="none"/><path d="M587 589V594" stroke="#dcecff" stroke-width="2.400" stroke-linecap="round"/><path d="M579 608Q587 615 595 608" stroke="#5aa9ff" stroke-width="1.800" fill="none" stroke-linecap="round"/>

<ellipse cx="62" cy="562" rx="27" ry="6" fill="#2b3444"/><ellipse cx="62" cy="559.500" rx="27" ry="6" fill="#465268"/>
<path d="M62 558L44 494L92 434" stroke="#465268" stroke-width="5" fill="none" stroke-linejoin="round" stroke-linecap="round"/><circle cx="44" cy="494" r="5.500" fill="#e8b04a"/><circle cx="62" cy="557" r="4" fill="#2b3444"/>
<g transform="translate(96 434) rotate(-30)"><ellipse cy="24" rx="26" ry="6" fill="${dark ? '#fff3c9' : '#8f6a2c'}"/>${dark ? '<circle cy="25" r="8" fill="#fffbe8"/>' : ''}<path d="M-7-11Q0-15 7-11L9-3C20 2 27 12 27 24Q0 15-27 24C-27 12-20 2-9-3z" fill="#e8b04a"/><path d="M-7-11L-9-3C-20 2-27 12-27 24Q-22 21.500-17 20.500C-16 10-10 3-3-1L-2-12.500Q-5-12-7-11z" fill="#f6cd78"/><path d="M-9-3Q0 0 9-3" stroke="#b98427" stroke-width="1.500" fill="none"/></g>

<g stroke="#fff" stroke-width="2.500" fill="none" stroke-linecap="round"><path class="steam" d="M622 522q-5-6 0-12"/><path class="steam" style="animation-delay:-1.500s" d="M634 522q5-6 0-12"/></g>
<path d="M641 536a9 9 0 0 1 0 17" stroke="#4d8f8b" stroke-width="5" fill="none"/><path d="M612 528H643V554Q643 561 636 561H619Q612 561 612 554z" fill="#5fa8a3"/>
<rect x="668" y="486" width="114" height="74" rx="10" fill="#3c4a5e"/><rect x="675" y="493" width="100" height="60" rx="5" fill="#d5e4cf"/>
<text x="725" y="521" text-anchor="middle" fill="#24332c" style="font-size:24px;font-weight:700">${temp}°C</text>
<text x="725" y="534" text-anchor="middle" fill="#24332c" style="font-size:11px">${label}</text><text x="725" y="547" text-anchor="middle" fill="#4d6357" style="font-size:10px">Tel Aviv</text>
${c.svg}${kb.pops}
${day && kind === 'clear' ? butterfly() : ''}
</g>
</g>
</svg>
`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const user = process.argv[2]
  if (!user) throw new Error('usage: node scene.mjs <github-user>')
  const [weather, commits] = await Promise.all([getWeather(), getCommits(user, process.env.GITHUB_TOKEN)])
  writeFileSync('scene.svg', render({ weather, commits, user }))
  console.log(weather, `${commits.length} commits`)
}
