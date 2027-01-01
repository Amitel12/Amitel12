// Draws scene.svg: Tel Aviv weather in the window, recent commits on the screen, a black cat roaming.
// Run: GITHUB_TOKEN=... node scene.mjs <github-user>
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const W = 840, H = 716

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
  s += `<path d="M352 179H678V262H400z" fill="${c.road}"/><path d="M352 179C352 196 398 220 424 262H400C378 222 344 196 352 179z" fill="${c.walk}"/>`
  s += `<path d="${shore}H404C382 222 346 196 352 179z" fill="${c.sand}"/><path class="surf" d="${shore}" fill="none" stroke="#fff" stroke-width="3" opacity="${day ? .8 : .35}" stroke-linecap="round"/>`
  if (day && !gloomy) s += [[342, 212, .6, '#e8604c'], [352, 228, .8, '#f4b740'], [336, 246, 1.1, '#4d9de0'], [368, 249, 1.1, '#e8604c']].map(([x, y, k, f]) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0V-9" stroke="#8a6a4a" stroke-width="1.500"/><path d="M-9-8Q0-19 9-8z" fill="${f}"/><path d="M-3-8Q0-17 3-8z" fill="#fff" opacity=".8"/></g>`).join('')

  // seafront road: wet sand, bike-path dashes, cars both ways
  s += `<path d="M352 180C322 181 318 187 336 197C356 209 326 238 276 262H290C338 238 364 209 342 197C326 188 330 183 352 180z" fill="#5b6f78" opacity=".28"/><path d="M356 181C362 200 398 226 414 262" stroke="#fff" stroke-width="1" stroke-dasharray="3 4" fill="none" opacity=".45"/><path d="M356 180L520 268" stroke="#fff" stroke-width="1.200" stroke-dasharray="5 6" fill="none" opacity=".4"/>`
  s += [['away', 0, '#d9534a'], ['away', 6, '#f2f2f2'], ['toward', 3, '#3d6fb4'], ['toward', 8.5, '#f0b63c']].map(([way, d, body]) => `<g class="${way}" style="animation-delay:-${d}s"><path d="M-7-3Q-7-6-5-6L-3.500-11H3.500L5-6Q7-6 7-3V0H-7z" fill="${day ? body : '#141830'}"/><path d="M-3.800-6.500L-2.800-10H2.800L3.800-6.500z" fill="#27364a"/><circle cx="-4.800" cy="-3.500" r="1.400" fill="${way === 'away' ? '#ff4d43' : '#fff3c4'}"/><circle cx="4.800" cy="-3.500" r="1.400" fill="${way === 'away' ? '#ff4d43' : '#fff3c4'}"/></g>`).join('')

  // seafront blocks, far to near, side walls aimed at the vanishing point
  const base = x => 184 + (x - 372) * .3
  ;[[396, 15, 24, 9], [418, 19, 40, 10], [446, 22, 34, 12], [476, 27, 58, 14], [514, 31, 44, 17], [556, 36, 74, 20], [604, 42, 58, 24], [656, 60, 112, 27]].forEach(([x, w, h, d], i) => {
    const b = base(x), t = b - h, f = d / (x - VX), px = x - d, py = y => y + (VY - y) * f, n = v => v.toFixed(1), k = .5 + (x - 396) / 330
    s += `<path d="M${x} ${n(t)}L${px} ${n(py(t))}V${n(py(b))}L${x} ${n(b)}z" fill="${c.side[i % 3]}"/><path d="M${x} ${n(t)}h${w}V262H${x}z" fill="${c.front[i % 3]}"/>`
    // balconies on the sea side, windows on the street side, a water tank on the roof
    let bal = ''; for (let y = t + 7 * k; y < b - 5 * k; y += 9 * k) bal += `M${x - 1} ${n(y)}L${n(px + 1)} ${n(py(y))}`
    s += `<path d="${bal}" stroke="${day ? c.glass : '#ffd77a'}" stroke-width="${n(3 * k)}" opacity="${day ? .75 : .5}"${day ? '' : ` stroke-dasharray="${n(4 * k)} ${n(5 * k)}"`}/>`
    s += lights(x + 3 * k, t + 6 * k, w - 4 * k, h - 8 * k, 8 * k, 9 * k)
    s += `<path d="M${n(x + w * .3)} ${n(t)}v-${n(5 * k)}h${n(7 * k)}v${n(5 * k)}z" fill="${c.front[(i + 1) % 3]}"/>`
    s += [0, 1, 2].map(j => `<circle cx="${n(px - 1 + j * d * .5)}" cy="${n(py(b) + (b - py(b)) * j * .5 - 1)}" r="${n((3.5 + (j % 2) * 1.500) * k)}" fill="${c.tree}"/>`).join('')
  })
  s += [[361, 197, .32], [373, 212, .48], [391, 233, .7], [414, 263, 1]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0Q5-22 1-44" stroke="${c.trunk}" stroke-width="4" fill="none"/><g class="palm" style="transform-origin:1px -44px" fill="${c.tree}">${[-168, -140, -100, -62, -20, 12, 165].map(a => `<path d="M0 0Q12-9 26 3Q12-2 0 3z" transform="translate(1 -44) rotate(${a})"/>`).join('')}</g></g>`).join('')

  // promenade street lamps
  if (!day) s += [[357, 187, .8], [365, 199, 1.1], [379, 213, 1.5], [396, 232, 2], [415, 256, 2.6]].map(([x, y, k]) => `<circle cx="${x}" cy="${y - 6 * k}" r="${k * 4}" fill="#ffd98a" opacity=".22"/><path d="M${x} ${y}v-${6 * k}" stroke="#1a1c33" stroke-width="${k * .6}"/><circle cx="${x}" cy="${y - 6 * k}" r="${k}" fill="#ffe9b0"/>`).join('')

  // treetops below our window
  s += times(24, i => { const x = 372 + i * 13.500, q = 6 + r() * 7; return `<circle cx="${x.toFixed(0)}" cy="${(264 - r() * 3).toFixed(0)}" r="${q.toFixed(1)}" fill="${c.tree}"/><circle cx="${(x - 2).toFixed(0)}" cy="${(260 - r() * 3).toFixed(0)}" r="${(q * .5).toFixed(1)}" fill="#fff" opacity=".1"/>` })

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
const PANES = [110, 322, 534], PW = 196, TOP = 30, BOTTOM = 264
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
function butterfly() {
  const wing = WING.flatMap((row, y) => [...row].map((c, x) => c === '.' ? '' : `<rect x="${(x - 6) * 2.5 - .6}" y="${(y - 5) * 2.5}" width="2.600" height="2.600" fill="${PIXEL[c]}"/>`)).join('')
  return `<g class="fly"><g class="flutter"><g shape-rendering="crispEdges"><g class="flap">${wing}</g><g transform="scale(-1 1)"><g class="flap">${wing}</g></g><path d="M-1.250-9h2.500v21h-2.500z" fill="#131c38"/></g></g></g>`
}

// ---------- cat: pixel art, every pose stands on (0,0) ----------
// Shapes are described in scene units, then sampled onto a coarse grid and outlined, so each frame is real pixels.
const PX = 2.5, INK = '#0a090d', FURS = { fur: '#2f2d37', hi: '#45424f', low: '#24222a', far: '#1e1c23' }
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
  const grid = new Map(), N = 42, at = i => (i + .5) * PX, near = [[1, 0], [-1, 0], [0, 1], [0, -1]]
  const each = f => { for (let j = -N; j < N; j++) for (let i = -N; i < N; i++) f(i, j, `${i},${j}`) }
  for (const [test, colour, edge] of parts) {
    if (edge) each((i, j, k) => { if (grid.has(k) && !test(at(i), at(j)) && near.some(([a, b]) => test(at(i + a), at(j + b)))) grid.set(k, INK) })
    each((i, j, k) => { const x = at(i), y = at(j); if (test(x, y)) grid.set(k, colour === 'body' ? !test(x, y - PX * 2) ? FURS.hi : !test(x, y + PX * 2) ? FURS.low : FURS.fur : FURS[colour] ?? colour) })
  }
  if (outline) { const add = []; each((i, j, k) => { if (!grid.has(k) && !skip?.(at(i), at(j)) && near.some(([a, b]) => grid.has(`${i + a},${j + b}`))) add.push(k) }); add.forEach(k => grid.set(k, INK)) }
  const runs = {}
  for (let j = -N; j < N; j++) for (let i = -N; i < N;) { const c = grid.get(`${i},${j}`); let n = 1; if (c) { while (grid.get(`${i + n},${j}`) === c) n++; runs[c] = (runs[c] ?? '') + `M${i} ${j + .5}h${n}` } i += n }
  return Object.entries(runs).map(([c, d]) => `<path stroke="${c}" d="${d}"/>`).join('')
}

// Flip-book: [[drawing, seconds], ...] looping on the page clock.
const flips = new Map()
function flip(frames) {
  const total = +frames.reduce((a, f) => a + f[1], 0).toFixed(3); let t = 0
  return `<g transform="scale(${PX})" shape-rendering="crispEdges">${frames.map(([svg, secs], i) => {
    const a = (t / total * 100).toFixed(2), b = ((t + secs) / total * 100).toFixed(2), key = `${a}|${b}|${total}`; t += secs
    if (!flips.has(key)) flips.set(key, `f${flips.size}`)
    return `<g class="${flips.get(key)}"${i ? ' opacity="0"' : ''}>${svg}</g>`
  }).join('')}</g>`
}
const flipCss = () => [...flips].map(([key, n]) => { const [a, b, total] = key.split('|'); return `@keyframes ${n}{${+a ? `0%{opacity:0}` : ''}${a}%{opacity:1}${+b < 100 ? `${b}%{opacity:0}` : ''}100%{opacity:${+b < 100 ? 0 : 1}}}.${n}{animation:${n} ${total}s step-end infinite}` }).join('')

// ---- heads
const EAR = '#8a82c2', EAR2 = '#665f9e', EYE = '#d6e58a', EYE2 = '#f3f8c9', WHISKER = '#5a5766'
const box = (x, y, w = 1, h = 1) => (a, b) => a >= x && a < x + w * PX && b >= y && b < y + h * PX
function head(view, X, Y, m = 1) { // m = -1 looks left
  const mv = t => (x, y) => t((x - X) * m, y - Y), p = (t, c, e) => [mv(t), c, e]
  if (view === 'side') return [
    p(tri([1, -8], [10, -34], [13, -5]), 'far'),
    p(tri([-12, -5], [-7, -38], [5, -9]), 'body', true), p(tri([-6, -10], [-5, -31], [2, -11]), EAR), p(tri([-6, -10], [-5, -31], [-3, -11]), EAR2),
    p((x, y) => ell(0, 0, 14.5, 12.5)(x, y) || ell(11, 4, 7.5, 5.5)(x, y), 'body'),
    p(ell(7, -1.5, 4, 6), EYE), p(box(5, -6), EYE2), p(box(7.5, -5, 1, 3), INK), p(box(16, 0), EAR),
    p(box(10, 7.5, 3), INK), p(box(1, 5, 2), WHISKER), p(box(-4, 7.5, 2), WHISKER),
  ]
  const back = view === 'back', shut = view === 'sleep' || view === 'blink'
  return [
    ...[-1, 1].flatMap(s => [p(tri([17 * s, -3], [14 * s, -38], [2 * s, -10]), 'body'), ...(back ? [] : [p(tri([14 * s, -8], [13 * s, -31], [5.5 * s, -11]), EAR), p(tri([14 * s, -8], [13 * s, -31], [11 * s, -9]), EAR2)])]),
    p(ell(0, 0, 18, 13), 'body'),
    ...(back ? [] : [
      ...[-1, 1].flatMap(s => shut ? [p(box(8 * s - 5, 0, 4), EYE), p(box(8 * s - 5, -2.5), EYE)] : [p(ell(8.8 * s, -.5, 6.5, 6.8), EYE), p(box(8.8 * s - 5, -5, 2), EYE2), p(box(7.5 * s - (s < 0 ? 2.5 : 0), -5, 1, 3), INK)]),
      p(box(-1.25, 5), EAR), p(box(-3.75, 7.5, 3), INK),
      ...[-1, 1].flatMap(s => [p(box(21 * s - 2.5, 2.5, 2), WHISKER), p(box(26 * s - 2.5, 0, 2), WHISKER), p(box(20 * s - 2.5, 7.5, 2), WHISKER), p(box(25 * s - 2.5, 10, 2), WHISKER)]),
    ]),
  ]
}

// ---- legs. [hip x, phase in seconds, on the far side?]. presses() uses the same numbers, so keys sink under real steps.
const STEP = .6, FAR = 7, LEGS = [[-20, .15, true], [24, .45, true], [-28, .45, false], [31, .15, false]]
function legShape([x, delay], t) {
  const q = ((t + delay) / STEP) % 1, a = (q < .55 ? -24 + 46 * q / .55 : 22 - 46 * (q - .55) / .45) * Math.PI / 180
  const b = a + (q < .55 ? 0 : Math.sin((q - .55) / .45 * Math.PI) * 48 * Math.PI / 180)
  const kx = x - 13 * Math.sin(a), ky = -30 + 13 * Math.cos(a), fx = kx - 13 * Math.sin(b), fy = ky + 13 * Math.cos(b)
  return cap([x, -32, 6], [kx, ky, 4.2], [fx, fy, 3.2], [fx + 4, fy + .4, 3])
}
const TRUNK = cap([-31, -36, 9], [-4, -34, 9.5], [26, -38, 9.5]), NECK = cap([26, -40, 8], [40, -55, 7])
const strides = far => flip(Array.from({ length: 8 }, (_, i) => [pixels(LEGS.filter(l => l[2] === far).map(l => [legShape(l, (i + .5) * STEP / 8), far ? 'far' : 'fur']), far ? {} : { skip: TRUNK }), STEP / 8]))
const wag = (shape, secs = .22) => flip([-1, -.5, 0, .5, 1, .5, 0, -.5].map(k => [pixels([[shape(k), 'fur']]), secs]))

const SEAT = [[ell(-11, -9, 9, 10), 'body'], [ell(11, -9, 9, 10), 'body'], [cap([0, -50, 6], [0, -34, 9.5], [0, -12, 12]), 'body']].map(([t, c]) => [ground(t), c])
const POSES = {
  // on top of the monitor, tail dangling over the screen
  lie: () => {
    const body = [[ground(cap([-22, -13, 13], [8, -14, 14], [36, -13, 14])), 'body'], [ground(ell(35, -11, 15, 12)), 'body', true], [cap([-24, -5, 4], [-26, 12, 3.6]), 'fur', true], [cap([-30, -4, 4], [-58, -3.5, 3.6]), 'fur', true]]
    const v = (view, m) => pixels([...body, ...head(view, -42, -25, m)])
    return wag(k => cap([46, -8, 4], [54, 2, 3.6], [55 + k * 3, 32, 3.2], [52 + k * 8, 56, 3.2], [58 + k * 10, 66, 3.2])) + flip([[v('side', -1), 4], [v('front'), 2.6], [v('blink'), .16], [v('front'), 1.6], [v('side', -1), 3], [v('side', 1), 2.4]])
  },
  // curled up asleep
  curl: () => flip([20, 21.5].map(ry => [pixels([[ground(ell(6, -14, 43, ry + 2)), 'body'], [ground(ell(28, -12, 19, 15)), 'body', true], [ground(cap([45, -9, 5], [24, -5, 4.4], [-4, -5, 3.6])), 'fur', true], ...head('sleep', -25, -13)]), 1.6]))
    + [0, 1, 2].map(i => `<text class="zzz" style="animation-delay:-${i}s;font-size:${11 + i * 3}px" x="-4" y="-46">z</text>`).join(''),
  // in profile, with a glance at you now and then
  walk: () => {
    const v = view => pixels([[TRUNK, 'body'], [NECK, 'fur'], ...head(view, 45, -61)])
    return `<g transform="translate(0 -${FAR})">${strides(true)}</g>` + wag(k => cap([-36, -39, 4], [-50, -45, 3.4], [-57 + k * 2, -62, 3.2], [-54 + k * 5, -80, 3]), .12)
      + flip([[v('side'), 2.8], [v('front'), 1.3], [v('side'), 2.1]]) + strides(false)
  },
  jump: () => flip([[pixels([[cap([24, -28, 4.5], [55, -17, 3.4]), 'far'], [cap([-28, -24, 5], [-50, -9, 3.4]), 'far'], [cap([-40, -30, 4], [-62, -40, 3.4], [-82, -37, 3]), 'fur'],
    [cap([-34, -28, 9], [0, -33, 9], [30, -37, 9]), 'body'], [cap([30, -34, 5], [64, -29, 3.4]), 'fur'], [cap([-36, -26, 6], [-62, -17, 3.4]), 'fur'], ...head('side', 47, -46)]), 1]]),
  // sitting and looking straight at you
  sit: () => {
    const paws = [[box(-1.25, -25, 1, 9), INK], [ground(ell(-6, -3, 5.5, 4)), 'hi'], [ground(ell(6, -3, 5.5, 4)), 'hi'], [box(-1.25, -5, 1, 2), INK]]
    const v = (view, m) => pixels([...SEAT, ...paws, ...head(view, 0, -62, m)])
    return wag(k => cap([14, -6, 4], [30, -10, 3.4], [41, -24 - k * 2, 3.2], [48 + k * 3, -40 - k * 2, 3.2])) + flip([[v('front'), 2.4], [v('blink'), .16], [v('front'), 1.5], [v('side'), 1.94]])
  },
  // from behind, watching the weather, turning its head to follow things
  watch: () => {
    const v = (view, m) => pixels([...SEAT, [box(-1.25, -40, 1, 7), 'low'], ...head(view, 0, -62, m)])
    return wag(k => cap([13, -5, 4], [28, -1, 3.6], [32 + k * 3, 16, 3.2], [27 + k * 7, 32, 3.2]), .26) + flip([[v('back'), 2.6], [v('side', -1), 2.2], [v('back'), 1.6], [v('side', 1), 1.8]])
  },
}

// The cat's loop: [pose, seconds, fromX, fromY, toX, toY]. Edit this list to change its routine.
export const ROUTINE = [
  ['lie', 16, 470, 337],
  ['jump', .9, 480, 337, 650, 598],
  ['walk', 9, 650, 598, 192, 598],
  ['sit', 6, 190, 598],
  ['curl', 14, 188, 598],
  ['jump', .9, 192, 598, 255, 272],
  ['walk', 6, 255, 272, 560, 272],
  ['watch', 10.2, 565, 272],
  ['curl', 10, 565, 272],
  ['jump', .8, 555, 272, 470, 337],
]

// A whole number of steps, so paws and keys stay in sync every time round.
export const loopSeconds = () => +ROUTINE.reduce((a, s) => a + s[1], 0).toFixed(3)

export function cat() {
  const total = loopSeconds()
  let t = 0, css = '', svg = ''
  ROUTINE.forEach(([pose, secs, x0, y0, x1 = x0, y1 = y0], i) => {
    const pc = p => +((t + secs * p) / total * 100).toFixed(3)
    const dir = x1 < x0 && pose !== 'curl' ? -1 : 1, steps = pose === 'jump' ? 10 : 1, lift = 45
    let kf = pc(0) > 0 ? `0%,${(pc(0) - .001).toFixed(3)}%{opacity:0}` : ''
    for (let k = 0; k <= steps; k++) {
      const p = k / steps, x = x0 + (x1 - x0) * p, y = y0 + (y1 - y0) * p - (pose === 'jump' ? lift * 4 * p * (1 - p) : 0)
      kf += `${pc(p)}%{opacity:1;transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px)}`
    }
    if (pc(1) < 100) kf += `${(pc(1) + .001).toFixed(3)}%,100%{opacity:0}`
    css += `@keyframes s${i}{${kf}}.s${i}{opacity:${i ? 0 : 1};transform:translate(${x0}px,${y0}px);animation:s${i} ${total.toFixed(1)}s linear infinite}`
    svg += `<g class="s${i}"><g transform="scale(${dir} 1)">${POSES[pose]()}</g></g>`
    t += secs
  })
  return { css: css + flipCss(), svg }
}

// ---------- keyboard: the keys under the cat's paws really go down ----------
const KEYS = [
  [['esc'], ...'1234567890-='].concat([['⌫', 2]]),
  [['tab', 1.5], ...'QWERTYUIOP[]', ['\\', 1.5]],
  [['caps', 1.75], ...'ASDFGHJKL;\'', ['enter', 2.25]],
  [['shift', 2.25], ...'ZXCVBNM,./', ['shift', 2.75]],
  [['ctrl', 1.25], ['❖', 1.25], ['alt', 1.25], ['', 6.25], ['alt', 1.25], ['fn', 1.25], ['<', 1.25], ['>', 1.25]],
].map((row, r) => { let u = 0; const left = 292 - r * 1.5, unit = (256 + r * 3) / 15; return row.map(k => { const [label, w] = Array.isArray(k) ? [k[0], k[1] ?? 1] : [k, 1]; const key = { label, x: left + u * unit, w: w * unit, y: 576 + r * 8.4 }; u += w; return key }) })

// When and where each paw lands on the keyboard -> { 'row-col': [seconds...] }
export function presses() {
  const hits = {}; let t0 = 0
  for (const [pose, secs, x0, y0, x1, y1] of ROUTINE) {
    if (pose === 'walk' && y0 > 500) for (const [hip, delay, far] of LEGS) for (let k = Math.ceil((t0 + delay) / STEP); k * STEP - delay < t0 + secs; k++) {
      const land = k * STEP - delay, x = x0 + (x1 - x0) * (land + STEP * .27 - t0) / secs + Math.sign(x1 - x0) * (hip + 1)
      const row = Math.floor((y0 - (far ? FAR : 0) - KEYS[0][0].y) / 8.4), col = KEYS[row].findIndex(q => x >= q.x && x < q.x + q.w)
      if (col >= 0) (hits[`${row}-${col}`] ??= []).push(land)
    }
    t0 += secs
  }
  return hits
}

function keyboard() {
  const total = loopSeconds(), hits = presses(), pc = t => (t / total * 100).toFixed(3)
  let css = '', caps = '', pops = '', n = 0
  KEYS.forEach((row, r) => row.forEach((k, c) => {
    const down = hits[`${r}-${c}`]?.sort((a, b) => a - b), id = `k${r}-${c}`
    if (down) {
      css += `@keyframes ${id}{0%{transform:none;color:#2c313e}${down.map(t => `${pc(t - .04)}%{transform:none;color:#2c313e}${pc(t + .03)}%,${pc(t + .3)}%{transform:translateY(2.200px);color:#8cc4ff}${pc(t + .45)}%{transform:none;color:#2c313e}`).join('')}100%{transform:none;color:#2c313e}}.${id}{animation:${id} ${total}s linear infinite}`
      if (n++ % 4 === 0) {
        const t = down[0], p = `p${id}`
        css += `@keyframes ${p}{0%,${pc(t)}%{opacity:0;transform:none}${pc(t + .08)}%{opacity:1}${pc(t + .9)}%,100%{opacity:0;transform:translate(8px,-16px)}}.${p}{opacity:0;animation:${p} ${total}s linear infinite}`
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
export function render({ weather, commits, user }) {
  const { kind, day, temp } = weather, c = cat(), dark = !day || kind === 'storm' || kind === 'rain'
  const label = { clear: day ? 'Sunny' : 'Clear night', cloudy: 'Partly cloudy', overcast: 'Cloudy', fog: 'Foggy', rain: 'Rainy', storm: 'Stormy' }[kind]
  const sky = SKY[kind][day ? 0 : 1]
  const [wall, wall2] = !day ? ['#474c78', '#33365a'] : dark ? ['#a9b5b0', '#8f9d99'] : ['#e3eadd', '#cbd8c8']
  const [wood, wood2, wood3] = day ? ['#c98d5a', '#a86f42', '#8d5a34'] : ['#a06c4a', '#7d5038', '#64402e']
  const sash = day ? ['#c9ae95', '#a88b73', '#7b614d'] : ['#8b7470', '#6b5757', '#463a42'], shade = day ? '#d5d6cf' : '#9fa2c2'
  const kb = keyboard()
  const trim = day ? '#fbfaf5' : '#c9cbe0'
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">
<title>${esc(`Tel Aviv now: ${temp}°C, ${label}. A black cat roams a desk where ${user}'s recent commits scroll by.`)}</title>
<style>
text{font:12px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.zzz{fill:#fff;opacity:0;font-weight:700;animation:zzz 3s linear infinite}
.shoot{opacity:0;animation:shoot 17s linear infinite}.surf{animation:surf 4s ease-in-out infinite alternate}.boat{animation:boat 40s ease-in-out infinite alternate}.key{color:#2c313e}.key text{font-size:4.600px;font-weight:700;fill:#cfe6ff;text-anchor:middle}.pop{font-size:11px;font-weight:700;fill:#fff;stroke:#1d3a78;stroke-width:2.500px;paint-order:stroke}
.away{animation:away 12s linear infinite}.toward{animation:toward 11s linear infinite}.gull{animation:gull 34s linear infinite}
.fly{transform:translate(-60px,300px);animation:fly 45s ease-in-out infinite}.flutter{animation:flutter .9s ease-in-out infinite alternate}.flap{animation:flap .28s steps(4) infinite alternate}
.wave{animation:wave 5s linear infinite}.twinkle{animation:twinkle 4s ease-in-out infinite}.spin{animation:spin 50s linear infinite}
.cloud{animation:cloud 80s linear infinite}.drift{animation:drift 5s ease-in-out infinite alternate}
.palm{animation:palm 3s ease-in-out infinite alternate}.rain{animation:rain ${kind === 'storm' ? .45 : .7}s linear infinite}
.trickle{animation:trickle 11s ease-in infinite}.mist{animation:mist 12s ease-in-out infinite alternate}
.bolt{opacity:0;animation:bolt 7s linear infinite}.steam{animation:steam 3s ease-out infinite}
@keyframes zzz{0%{opacity:0;transform:none}25%{opacity:.9}100%{opacity:0;transform:translate(20px,-34px)}}
@keyframes shoot{0%,30%{opacity:0;transform:translate(640px,76px)}31%{opacity:1}35%{opacity:1}37%,100%{opacity:0;transform:translate(430px,161px)}}
@keyframes surf{to{transform:translateX(-5px)}}
@keyframes boat{to{transform:translateX(70px)}}
@keyframes away{0%{transform:translate(546px,272px) scale(1.100)}35%{transform:translate(416px,208px) scale(.420)}100%{transform:translate(360px,182px) scale(.060)}}
@keyframes toward{0%{transform:translate(356px,182px) scale(.060)}65%{transform:translate(402px,210px) scale(.420)}100%{transform:translate(496px,274px) scale(1.150)}}
@keyframes gull{0%{transform:translate(150px,30px)}60%,100%{transform:translate(690px,-10px)}}
@keyframes flap{to{transform:scaleX(.25)}}
@keyframes flutter{from{transform:translateY(-4px) rotate(-6deg)}to{transform:translateY(5px) rotate(8deg)}}
@keyframes fly{0%,12%{transform:translate(880px,330px)}17%{transform:translate(770px,400px)}21%{transform:translate(690px,350px)}25%,36%{transform:translate(728px,472px)}41%{transform:translate(655px,390px)}46%{transform:translate(610px,300px)}52%{transform:translate(500px,312px)}58%{transform:translate(330px,300px)}64%{transform:translate(200px,380px)}70%{transform:translate(120px,330px)}76%,100%{transform:translate(-60px,260px)}}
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
${c.css}${kb.css}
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

<rect x="402" y="528" width="36" height="28" fill="#15171e"/><path d="M364 556Q364 551 372 551H468Q476 551 476 556V559H364z" fill="#2a2e3a"/>
<rect x="246" y="336" width="348" height="196" rx="8" fill="#1d2029"/><path d="M254 337H586" stroke="#565e74" stroke-width="1.500"/>
<rect x="255" y="346" width="330" height="170" rx="3" fill="#07090d"/><rect x="255" y="346" width="330" height="22" rx="3" fill="#161a23"/>
<circle cx="268" cy="357" r="3.500" fill="#ff6b5e"/><circle cx="279" cy="357" r="3.500" fill="#f7cf4d"/><circle cx="290" cy="357" r="3.500" fill="#5fcf80"/>
<text x="304" y="361" fill="#aeb8cc">${esc(cut(user, 24))} $ git log</text>
<g clip-path="url(#crt)">${screen(commits)}</g>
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
