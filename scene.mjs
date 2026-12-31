// Draws scene.svg: Tel Aviv weather in the window, recent commits on the screen, a black cat roaming.
// Run: GITHUB_TOKEN=... node scene.mjs <github-user>
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const W = 840, H = 680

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
    ? `<g transform="translate(286 92)"><circle r="60" fill="#fff3b8" opacity=".25"/><g class="spin">${times(12, i => `<path d="M0-36V-45" transform="rotate(${i * 30})" stroke="#ffd54a" stroke-width="4" stroke-linecap="round"/>`)}</g><circle r="27" fill="#ffd23f"/><circle cx="-6" cy="-6" r="17" fill="#ffe27a" opacity=".7"/></g>`
    : '<circle cx="286" cy="90" r="52" fill="#fff6d0" opacity=".07"/><circle cx="286" cy="90" r="38" fill="#fff6d0" opacity=".08"/><path d="M294 64a27 27 0 1 0 17 38a22 22 0 1 1-17-38z" fill="#fdf3c8"/>'

  // One viewpoint: a flat above the promenade. Everything recedes to (352,178) on the horizon.
  const VX = 352, VY = 178
  const c = day
    ? gloomy
      ? { sea: '#6b8998', deep: '#55717f', sand: '#c3b697', walk: '#c9c4b8', road: '#8b9294', far: '#a3b0b8', mid: '#8b9aa5', side: ['#dcd8ce', '#d2cfc8', '#cdd3d6'], front: ['#b7b2a8', '#aca9a2', '#a5adb2'], glass: '#6d8290', tree: '#5d7a60', trunk: '#6d5a48' }
      : { sea: '#3aa3c4', deep: '#2583ad', sand: '#f0dca6', walk: '#e8dfcd', road: '#a9b0ae', far: '#b3cfdd', mid: '#94b3c6', side: ['#fffaf0', '#fbeedb', '#f0f5f6'], front: ['#e3d6c1', '#dcc4a4', '#cdd9de'], glass: '#7ba6bd', tree: '#5c9a5c', trunk: '#86633f' }
    : { sea: '#1b2f5c', deep: '#142449', sand: '#6e6270', walk: '#4a4a6c', road: '#2a2f50', far: '#2c3766', mid: '#28315c', side: ['#3c4576', '#434571', '#38477a'], front: ['#272e56', '#2c2d52', '#24305a'], glass: '#1b2145', tree: '#2f5a58', trunk: '#3a3048' }
  const shore = 'M352 180C322 181 318 187 336 197C356 209 326 238 276 262'
  s += `<rect x="162" y="${VY}" width="516" height="84" fill="${c.sea}"/><rect x="162" y="${VY}" width="516" height="14" fill="${c.deep}" opacity=".7"/>`
  if (!gloomy) s += times(9, i => `<path class="twinkle" style="animation-delay:-${(i * .9) % 4}s" d="M${286 - 5 - i * 2.2 + (i % 3) * 4} ${182 + i * 8}h${10 + i * 3}" stroke="${day ? '#fff6cf' : '#fdf3c8'}" stroke-width="2" stroke-linecap="round" opacity=".7"/>`)
  s += times(8, i => `<path class="drift" style="animation-delay:-${i * .7}s" d="M${178 + (i * 53) % 110} ${188 + i * 9}h${8 + i * 2}" stroke="#fff" stroke-width="1.300" opacity=".3" stroke-linecap="round"/>`)
  if (!wet) s += `<g class="boat"><path d="M222 181h15l-3 4h-9z" fill="${day ? '#8a5a3c' : '#10162f'}"/><path d="M229 180V165L237 179zM227.500 180V168L222 179z" fill="${day ? '#fff' : '#8088ad'}"/></g>`

  // distant city, then the Azrieli towers further inland
  s += times(27, i => { const h = 7 + i * 1.1 + r() * 14; return `<rect x="${354 + i * 12}" y="${(186 - h).toFixed(0)}" width="12.500" height="${h.toFixed(0)}" fill="${c.far}"/>` })
  const lights = (x, y, w, h, dx, dy, on = c.glass) => { let o = '', l = ''; for (let b = y; b < y + h - dy * .7; b += dy) for (let a = x; a < x + w - dx * .5; a += dx) { const q = `M${a.toFixed(1)} ${b.toFixed(1)}h${(dx * .55).toFixed(1)}v${(dy * .5).toFixed(1)}h-${(dx * .55).toFixed(1)}z`; if (!day && r() < .45) l += q; else o += q } return `<path d="${o}" fill="${on}"/>` + (l && `<path d="${l}" fill="#ffd77a"/>`) }
  s += [[498, 98, 25, 'round'], [533, 112, 24, ''], [566, 126, 24, 'slant']].map(([x, y, w, top]) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${225 - y}" fill="${c.mid}"/>` + (top === 'round' ? `<ellipse cx="${x + w / 2}" cy="${y}" rx="${w / 2}" ry="3.500" fill="${c.mid}"/>` : top ? `<path d="M${x} ${y}L${x + w} ${y - 11}V${y}z" fill="${c.mid}"/>` : '')
    + lights(x + 3, y + 5, w - 5, 100, 5, 6.5, day ? '#ffffff55' : c.glass)).join('')

  // land: road, promenade, beach, surf
  s += `<path d="M352 179H678V262H400z" fill="${c.road}"/><path d="M352 179C352 196 398 220 424 262H400C378 222 344 196 352 179z" fill="${c.walk}"/>`
  s += `<path d="${shore}H404C382 222 346 196 352 179z" fill="${c.sand}"/><path class="surf" d="${shore}" fill="none" stroke="#fff" stroke-width="3" opacity="${day ? .8 : .35}" stroke-linecap="round"/>`
  if (day && !gloomy) s += [[342, 212, .6, '#e8604c'], [352, 228, .8, '#f4b740'], [336, 246, 1.1, '#4d9de0'], [368, 249, 1.1, '#e8604c']].map(([x, y, k, f]) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0V-9" stroke="#8a6a4a" stroke-width="1.500"/><path d="M-9-8Q0-19 9-8z" fill="${f}"/><path d="M-3-8Q0-17 3-8z" fill="#fff" opacity=".8"/></g>`).join('')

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

  const n = { clear: 1, cloudy: 4, overcast: 8, fog: 3, rain: 8, storm: 9 }[kind]
  const tint = day ? (wet ? '#7f8c98' : gloomy ? '#c3ccd1' : '#fff') : (wet ? '#39415c' : '#6a7299')
  s += times(n, i => `<g class="cloud" style="animation-duration:${70 + (i % 4) * 18}s;animation-delay:-${i * 17 + 9}s"><g transform="translate(0 ${58 + (i * 23) % 50}) scale(${(.7 + (i % 3) * .3).toFixed(1)})" fill="${tint}" opacity=".88"><circle cx="24" r="16"/><circle cx="48" cy="-9" r="22"/><circle cx="74" cy="-1" r="17"/><rect x="8" y="-2" width="84" height="18" rx="9"/></g></g>`)
  if (kind === 'fog') s += '<rect x="162" y="40" width="516" height="222" fill="url(#haze)"/>' + times(3, i => `<ellipse class="mist" style="animation-delay:-${i * 4}s" cx="${330 + i * 90}" cy="${150 + i * 34}" rx="260" ry="20" fill="${day ? '#fff' : '#9aa2b8'}" opacity=".3"/>`)
  if (kind === 'storm') s += '<g class="bolt"><rect x="162" y="40" width="516" height="222" fill="#dfe6ff" opacity=".45"/><path d="M262 78L236 134H254L238 186L284 120H264L282 78z" fill="#fff3a6"/></g>'
  if (wet) {
    const drops = times(kind === 'storm' ? 95 : 60, () => { const x = (160 + r() * 560).toFixed(0), y = (r() * 222).toFixed(0); return `M${x} ${y}l-4 14M${x} ${+y + 222}l-4 14` })
    s += `<path class="rain" d="${drops}" stroke="#dbeaf6" stroke-width="1.600" opacity=".6" stroke-linecap="round"/>`
    s += times(9, i => `<ellipse class="trickle" style="animation-delay:-${(i * 1.3).toFixed(1)}s" cx="${185 + i * 58}" cy="${50 + (i * 37) % 80}" rx="2" ry="3.500" fill="#eef6fc" opacity=".7"/>`)
  }
  return s
}

// Minecraft-style glass: square panes, pale pixel edge, stair-step glints. One pixel = 6 units.
function panes(trim) {
  const px = (x, y, w = 1, h = 1) => `M${x * 6} ${y * 6}h${w * 6}v${h * 6}h-${w * 6}z`
  const edge = px(0, 0, 21) + px(0, 17, 21) + px(0, 1, 1, 16) + px(20, 1, 1, 16)
  const glint = [[2, 5], [3, 4], [4, 3], [5, 2], [2, 7], [3, 6], [4, 5], [5, 4], [6, 3], [7, 2]].map(([x, y]) => px(x, y)).join('')
  return `<g shape-rendering="crispEdges">${times(8, i => `<g transform="translate(${162 + (i % 4) * 130} ${40 + (i >> 2) * 114})" fill="#eaf6ff"><path d="${edge}" opacity=".12"/><path d="${glint}" opacity=".26"/></g>`)}`
    + `<path d="M288 40h4v222h-4zM418 40h4v222h-4zM548 40h4v222h-4zM162 148h516v6h-516z" fill="${trim}"/></g>`
}

// Gathered curtain: every fold runs from the rod, through the tie-back, to the hem.
function curtain(c1, c2, c3) {
  const at = f => { const l = (a, b) => (a + (b - a) * f).toFixed(1); return [`${l(82, 216)} 24`, `C${l(82, 212)} 100 ${l(80, 166)} 160 ${l(84, 116)} 198`, `C${l(82, 126)} 226 ${l(78, 142)} 262 ${l(78, 146)} ${l(306, 300)}`] }
  const back = f => { const l = (a, b) => (a + (b - a) * f).toFixed(1); return `C${l(78, 142)} 262 ${l(82, 126)} 226 ${l(84, 116)} 198C${l(80, 166)} 160 ${l(82, 212)} 100 ${l(82, 216)} 24` }
  const fold = (a, b, fill) => { const [m, x, y] = at(a), hem = (78 + 68 * b).toFixed(1); return `<path d="M${m}${x}${y}Q${(78 + 34 * (a + b)).toFixed(1)} 309 ${hem} ${(306 - 6 * b).toFixed(1)}${back(b)}z" fill="${fill}"/>` }
  return fold(0, 1, c1) + times(6, i => fold(i / 6, i / 6 + .075, c2) + fold(i / 6 + .085, i / 6 + .125, c3))
    + `<path d="M80 194Q100 206 120 193L121 202Q100 215 80 203z" fill="#e8b04a"/>`
    + times(6, i => `<circle cx="${92 + i * 23}" cy="19" r="6" fill="none" stroke="#e8b04a" stroke-width="2"/>`)
}

// ---------- cat: every pose stands on (0,0) ----------
// Drawn twice, a slightly fatter rim layer then the fur, so parts merge into one smooth silhouette.
const LAYERS = [
  [d => `<path class="rim" d="${d}"/>`, (d, w) => `<path class="rim line" d="${d}" style="stroke-width:${w + 2.6}"/>`],
  [d => `<path class="fur" d="${d}"/>`, (d, w) => `<path class="fur line" d="${d}" style="stroke-width:${w}"/>`],
]
const solid = draw => LAYERS.map(l => draw(...l)).join('')
const swing = (cls, ox, oy, body, delay = 0) => `<g class="${cls}" style="transform-origin:${ox}px ${oy}px;animation-delay:-${delay}s">${body}</g>`
const crease = d => `<path class="crease" d="${d}"/>`
const HEAD = 'M-17-3C-18-13-17-22-14-26C-9-24-6-18-4-14.500Q0-15.500 4-14.500C6-18 9-24 14-26C17-22 18-13 17-3C19 5 11 12.500 0 12.500C-11 12.500-19 5-17-3z'
const skull = (x, y, S) => `<g transform="translate(${x} ${y})">${S(HEAD)}</g>`
function face(x, y, asleep) {
  const eye = cx => `<ellipse cx="${cx}" cy="-1.500" rx="4.800" ry="4.700" fill="#f7cf4d"/><ellipse cx="${cx}" cy="-1.500" rx="2.300" ry="4" fill="#0c0a10"/><circle cx="${cx + 1.4}" cy="-3.200" r="1.200" fill="#fff"/>`
  return `<g transform="translate(${x} ${y})"><path d="M-14.500-13C-15-18-14-21-13-22.500C-10-20.500-8-17-7-14.500zM14.500-13C15-18 14-21 13-22.500C10-20.500 8-17 7-14.500z" fill="#8a5b70"/>`
    + (asleep ? '<path d="M-11-1q4 3.500 8 0M3-1q4 3.500 8 0" stroke="#b5add0" stroke-width="1.600" fill="none" stroke-linecap="round"/>' : `<g class="blink" style="transform-origin:0 -1px">${eye(-7)}${eye(7)}</g>`)
    + '<path d="M-1.800 4h3.600L0 6.200z" fill="#e295a6"/><path d="M0 6v1.500M-3.500 7.500Q-1.500 9.500 0 7.500Q1.500 9.500 3.500 7.500" stroke="#8d86a6" stroke-width=".9" fill="none" stroke-linecap="round"/><path d="M-11 5l-12-2M-11 7l-11 2.500M11 5l12-2M11 7l11 2.500" stroke="#a7a0c0" stroke-width=".7" stroke-linecap="round"/></g>'
}
// thigh and shin swing separately, so the knee bends as the paw comes forward
const leg = (x, delay) => solid((S, L) => swing('leg', x, -30, L(`M${x}-30L${x - 1}-17`, 10) + swing('shin', x - 1, -17, L(`M${x - 1}-17L${x}-4H${x + 3}`, 7.5), delay), delay))
const POSES = {
  // sprawled on top of the monitor, tail dangling over the screen
  lie: () => solid((S, L) => swing('tail', 48, -8, L('M46-9C64-6 52 14 54 34S44 60 52 70C55 74 60 72 60 68', 7.5))
    + swing('breathe', 0, 0, S('M-50 0C-60-12-50-30-34-31C-14-34-2-29 14-35C38-42 58-25 54-7C53-1 50 0 46 0z'))
    + swing('paw', -24, -4, L('M-24-5C-26 3-23 8-25 14', 8.5)) + L('M-40-4H-60', 8.5) + skull(-42, -26, S))
    + crease('M18-4C14-22 32-30 46-18') + face(-42, -26),
  // curled up asleep
  curl: () => solid((S, L) => swing('breathe', 0, 0, S('M-46-4C-52-28-26-42 4-41C36-40 54-22 48-6C46 0 38 1 30 1H-34C-40 1-45 0-46-4z')) + L('M43-9C38 0 14 1-4-3', 8.500) + skull(-27, -14, S))
    + crease('M42-15C32-6 12-6-4-8') + crease('M12-12C12-30 32-34 42-20') + crease('M-12-24C-6-18-7-8-12-4') + face(-27, -14, true)
    + [0, 1, 2].map(i => `<text class="zzz" style="animation-delay:-${i}s;font-size:${11 + i * 3}px" x="-8" y="-42">z</text>`).join(''),
  walk: () => `<g opacity=".999">${leg(-20, .15)}${leg(24, .45)}</g><g class="bob">`
    + solid((S, L) => swing('tail', -32, -40, L('M-31-41C-50-41-47-62-57-74C-61-79-67-76-66-71', 6.5))
      + S('M-37-35C-36-48-18-49-4-46C8-44 18-46 28-52C39-57 47-46 42-33C39-24 28-22 18-22C4-21-6-24-16-20C-28-17-38-24-37-35z') + skull(46, -55, S))
    + face(46, -55) + `</g>${leg(-28, .45)}${leg(31, .15)}`
    // cover the seam where the near legs meet the body
    + LAYERS[1][0]('M-34-34C-34-44-20-45-18-34C-18-28-34-27-34-34zM24-34C24-44 38-44 38-34C38-28 24-27 24-34z'),
  jump: () => solid((S, L) => L('M-38-34C-54-38-62-50-78-47', 6.5) + L('M-34-28C-44-26-50-18-61-17', 8) + L('M-28-26C-38-19-44-12-54-10', 8) + L('M34-32C46-29 52-27 62-27', 8) + L('M28-28C40-23 47-19 56-18', 8)
    + S('M-43-31C-41-43-22-45-4-42C14-41 26-46 38-46C49-44 49-32 40-27C26-20 8-23-8-22C-26-19-44-20-43-31z') + skull(51, -45, S)) + face(51, -45),
  // from behind, watching the weather
  sit: () => solid((S, L) => swing('tail', 14, -5, L('M14-6C38-5 34 16 27 32C25 38 29 41 33 39', 7.5))
    + S('M-20 0C-35-2-33-20-24-35C-18-46-13-53 0-54C13-53 18-46 24-35C33-20 35-2 20 0z') + swing('look', 0, -54, skull(0, -63, S)))
    + crease('M-13-2C-24-6-22-18-15-22') + crease('M13-2C24-6 22-18 15-22'),
}

// The cat's loop: [pose, seconds, fromX, fromY, toX, toY]. Edit this list to change its routine.
export const ROUTINE = [
  ['lie', 16, 470, 337],
  ['jump', .9, 480, 337, 650, 578],
  ['walk', 9, 650, 578, 192, 578],
  ['curl', 14, 188, 578],
  ['jump', .9, 192, 578, 255, 279],
  ['walk', 6, 255, 279, 560, 279],
  ['sit', 10, 565, 279],
  ['curl', 10, 565, 279],
  ['jump', .8, 555, 279, 470, 337],
]

export function cat() {
  const total = ROUTINE.reduce((a, s) => a + s[1], 0)
  let t = 0, css = '', svg = ''
  ROUTINE.forEach(([pose, secs, x0, y0, x1 = x0, y1 = y0], i) => {
    const pc = p => +((t + secs * p) / total * 100).toFixed(3)
    const dir = x1 < x0 && pose !== 'curl' ? -1 : 1, steps = pose === 'jump' ? 10 : 1, lift = 45
    let kf = pc(0) > 0 ? `0%,${(pc(0) - .001).toFixed(3)}%{opacity:0}` : ''
    for (let k = 0; k <= steps; k++) {
      const p = k / steps, x = x0 + (x1 - x0) * p, y = y0 + (y1 - y0) * p - (pose === 'jump' ? lift * 4 * p * (1 - p) : 0)
      const slope = pose === 'jump' ? Math.atan2(y1 - y0 - lift * 4 * (1 - 2 * p), Math.abs(x1 - x0)) * 180 / Math.PI * dir * .6 : 0
      kf += `${pc(p)}%{opacity:1;transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${slope.toFixed(1)}deg)}`
    }
    if (pc(1) < 100) kf += `${(pc(1) + .001).toFixed(3)}%,100%{opacity:0}`
    css += `@keyframes s${i}{${kf}}.s${i}{opacity:${i ? 0 : 1};transform:translate(${x0}px,${y0}px);animation:s${i} ${total.toFixed(1)}s linear infinite}`
    svg += `<g class="s${i}"><g transform="scale(${dir} 1)">${POSES[pose]()}</g></g>`
    t += secs
  })
  return { css, svg }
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
  const drape = day ? ['#e08a6d', '#c56f53', '#efa68c'] : ['#9c5267', '#763b50', '#b56a7f']
  const rim = dark ? '#7a739c' : '#453e5c'
  const trim = day ? '#fbfaf5' : '#c9cbe0'
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">
<title>${esc(`Tel Aviv now: ${temp}°C, ${label}. A black cat roams a desk where ${user}'s recent commits scroll by.`)}</title>
<style>
text{font:12px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.zzz{fill:#fff;opacity:0;font-weight:700;animation:zzz 3s linear infinite}
.tail{animation:sway 3.2s ease-in-out infinite alternate}.look{animation:look 6s ease-in-out infinite}
.leg{animation:leg .6s linear infinite}.shin{animation:shin .6s ease-in-out infinite}.bob{animation:bob .3s ease-in-out infinite alternate}
.rim{fill:${rim};stroke:${rim};stroke-width:2.6px;stroke-linejoin:round}.fur{fill:#15121b}.line{fill:none;stroke-linecap:round;stroke-linejoin:round}.fur.line{stroke:#15121b}
.crease{fill:none;stroke:${rim};stroke-width:1.2px;stroke-linecap:round;opacity:.7}
.shoot{opacity:0;animation:shoot 17s linear infinite}.surf{animation:surf 4s ease-in-out infinite alternate}.boat{animation:boat 40s ease-in-out infinite alternate}.wave{animation:wave 5s linear infinite}.paw{animation:paw 4s ease-in-out infinite}
.breathe{animation:breathe 3.4s ease-in-out infinite}.blink{animation:blink 4.5s infinite}
.twinkle{animation:twinkle 4s ease-in-out infinite}.spin{animation:spin 50s linear infinite}
.cloud{animation:cloud 80s linear infinite}.drift{animation:drift 5s ease-in-out infinite alternate}
.palm{animation:palm 3s ease-in-out infinite alternate}.rain{animation:rain ${kind === 'storm' ? .45 : .7}s linear infinite}
.trickle{animation:trickle 11s ease-in infinite}.mist{animation:mist 12s ease-in-out infinite alternate}
.bolt{opacity:0;animation:bolt 7s linear infinite}.steam{animation:steam 3s ease-out infinite}
@keyframes zzz{0%{opacity:0;transform:none}25%{opacity:.9}100%{opacity:0;transform:translate(20px,-34px)}}
@keyframes sway{from{transform:rotate(-9deg)}to{transform:rotate(10deg)}}
@keyframes look{0%,35%,100%{transform:none}50%,80%{transform:translateX(-4px) rotate(-9deg)}}
@keyframes leg{0%,100%{transform:rotate(-24deg)}55%{transform:rotate(22deg)}}
@keyframes shin{0%,55%,100%{transform:none}78%{transform:rotate(42deg)}}
@keyframes bob{to{transform:translateY(-1.2px)}}
@keyframes shoot{0%,30%{opacity:0;transform:translate(640px,58px)}31%{opacity:1}35%{opacity:1}37%,100%{opacity:0;transform:translate(430px,143px)}}
@keyframes surf{to{transform:translateX(-5px)}}
@keyframes boat{to{transform:translateX(70px)}}
@keyframes wave{to{transform:translateX(240px)}}
@keyframes paw{0%,80%,100%{transform:none}90%{transform:rotate(16deg)}}
@keyframes breathe{50%{transform:scaleY(1.05)}}
@keyframes blink{0%,94%,100%{transform:none}97%{transform:scaleY(.08)}}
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
${c.css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<defs>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient>
<linearGradient id="wall" x2="0" y2="1"><stop stop-color="${wall}"/><stop offset="1" stop-color="${wall2}"/></linearGradient>
<radialGradient id="glow"><stop stop-color="#ffd98a" stop-opacity=".6"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
<clipPath id="room"><rect width="${W}" height="${H}" rx="16"/></clipPath>
<clipPath id="glass"><rect x="162" y="40" width="516" height="222"/></clipPath>
<clipPath id="crt"><rect x="255" y="368" width="330" height="148"/></clipPath>
<clipPath id="keys"><path d="M322 564H498L505 583H315z"/></clipPath>
<linearGradient id="led" gradientUnits="userSpaceOnUse" x1="-46" x2="194" y1="0" y2="0" spreadMethod="repeat"><stop stop-color="#1f7bff"/><stop offset=".35" stop-color="#4fa3ff"/><stop offset=".5" stop-color="#fff"/><stop offset=".65" stop-color="#4fa3ff"/><stop offset="1" stop-color="#1f7bff"/></linearGradient>
<linearGradient id="trail"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="haze" x2="0" y2="1"><stop stop-color="${sky[1]}" stop-opacity=".25"/><stop offset=".6" stop-color="${sky[1]}" stop-opacity=".8"/><stop offset="1" stop-color="${sky[1]}" stop-opacity=".45"/></linearGradient>
<linearGradient id="cone" x1="0" y1="0" x2=".5" y2="1"><stop stop-color="#ffe3a0" stop-opacity=".6"/><stop offset="1" stop-color="#ffd98a" stop-opacity=".08"/></linearGradient>
<radialGradient id="back"><stop stop-color="#6aa8ff" stop-opacity=".5"/><stop offset="1" stop-color="#6aa8ff" stop-opacity="0"/></radialGradient>
</defs>
<g clip-path="url(#room)">
<rect width="${W}" height="${H}" fill="url(#wall)"/>
<rect y="652" width="${W}" height="28" fill="${wood3}"/><rect y="640" width="${W}" height="12" fill="${trim}"/>

<rect x="150" y="28" width="540" height="246" rx="4" fill="${trim}"/>
<g clip-path="url(#glass)">${view(weather)}${panes(trim)}</g>
<rect x="136" y="270" width="568" height="16" rx="3" fill="${trim}"/><rect x="142" y="286" width="556" height="6" fill="#000" opacity=".14"/>
<rect x="66" y="16" width="708" height="7" rx="3.500" fill="${wood3}"/><circle cx="66" cy="19.500" r="8" fill="${wood3}"/><circle cx="774" cy="19.500" r="8" fill="${wood3}"/>
${curtain(...drape)}<g transform="translate(${W} 0) scale(-1 1)">${curtain(...drape)}</g>

${dark ? '<ellipse cx="420" cy="440" rx="290" ry="170" fill="url(#back)"/>' : ''}
<rect x="62" y="600" width="20" height="56" fill="${wood3}"/><rect x="758" y="600" width="20" height="56" fill="${wood3}"/>
<path d="M54 544H786L816 590H24z" fill="${wood}"/><rect x="24" y="590" width="792" height="15" rx="3" fill="${wood2}"/>
${dark ? '<ellipse cx="166" cy="567" rx="112" ry="20" fill="url(#glow)"/><path d="M86 468L131 441L262 566Q170 588 74 566z" fill="url(#cone)"/>' : ''}
<path d="M300 554H568L582 587H286z" fill="#20232d"/><path d="M300 554H568L582 587H286z" fill="none" stroke="#3a4052"/>

<rect x="402" y="528" width="36" height="28" fill="#15171e"/><path d="M364 556Q364 551 372 551H468Q476 551 476 556V559H364z" fill="#2a2e3a"/>
<rect x="246" y="336" width="348" height="196" rx="8" fill="#1d2029"/><path d="M254 337H586" stroke="#565e74" stroke-width="1.500"/>
<rect x="255" y="346" width="330" height="170" rx="3" fill="#07090d"/><rect x="255" y="346" width="330" height="22" rx="3" fill="#161a23"/>
<circle cx="268" cy="357" r="3.500" fill="#ff6b5e"/><circle cx="279" cy="357" r="3.500" fill="#f7cf4d"/><circle cx="290" cy="357" r="3.500" fill="#5fcf80"/>
<text x="304" y="361" fill="#aeb8cc">${esc(cut(user, 24))} $ git log</text>
<g clip-path="url(#crt)">${screen(commits)}</g>
<circle cx="420" cy="524.500" r="2" fill="#7db8ff"/>

<path d="M322 563H498L506 582Q506 585 503 585H317Q314 585 314 582z" fill="#0b0c10"/>
<g clip-path="url(#keys)"><rect class="wave" x="-46" y="564" width="720" height="19" fill="url(#led)"/>${times(4, i => times(i === 3 ? 7 : 15, j => {
  const x0 = 322.5 - i * 1.7, w = (498 - x0 + i * 1.6) / 15, [k, n] = i < 3 ? [j, 1] : [[0, 1], [1, 1], [2, 1], [3, 7], [10, 1], [11, 2], [13, 2]][j]
  return `<rect x="${(x0 + k * w + .8).toFixed(1)}" y="${565 + i * 4.6}" width="${(n * w - 1.8).toFixed(1)}" height="3.100" rx=".8" fill="#191b22"/>`
}))}</g>
<ellipse cx="543" cy="575" rx="13" ry="8" fill="#4d9dff" opacity=".35"/><path d="M532 574C532 566 538 564 543 564S554 566 554 574S549 582 543 582S532 581 532 574z" fill="#0d0e13" stroke="#3a4052"/><path d="M543 565V571" stroke="#dcecff" stroke-width="1.800" stroke-linecap="round"/><path d="M536 578Q543 582 550 578" stroke="#5aa9ff" stroke-width="1.500" fill="none" stroke-linecap="round"/>

<ellipse cx="62" cy="562" rx="27" ry="6" fill="#2b3444"/><ellipse cx="62" cy="559.500" rx="27" ry="6" fill="#465268"/>
<path d="M62 558L44 494L92 434" stroke="#465268" stroke-width="5" fill="none" stroke-linejoin="round" stroke-linecap="round"/><circle cx="44" cy="494" r="5.500" fill="#e8b04a"/><circle cx="62" cy="557" r="4" fill="#2b3444"/>
<g transform="translate(96 434) rotate(-30)"><ellipse cy="24" rx="26" ry="6" fill="${dark ? '#fff3c9' : '#8f6a2c'}"/>${dark ? '<circle cy="25" r="8" fill="#fffbe8"/>' : ''}<path d="M-7-11Q0-15 7-11L9-3C20 2 27 12 27 24Q0 15-27 24C-27 12-20 2-9-3z" fill="#e8b04a"/><path d="M-7-11L-9-3C-20 2-27 12-27 24Q-22 21.500-17 20.500C-16 10-10 3-3-1L-2-12.500Q-5-12-7-11z" fill="#f6cd78"/><path d="M-9-3Q0 0 9-3" stroke="#b98427" stroke-width="1.500" fill="none"/></g>

<g stroke="#fff" stroke-width="2.500" fill="none" stroke-linecap="round"><path class="steam" d="M622 522q-5-6 0-12"/><path class="steam" style="animation-delay:-1.500s" d="M634 522q5-6 0-12"/></g>
<path d="M641 536a9 9 0 0 1 0 17" stroke="#4d8f8b" stroke-width="5" fill="none"/><path d="M612 528H643V554Q643 561 636 561H619Q612 561 612 554z" fill="#5fa8a3"/>
<rect x="668" y="486" width="114" height="74" rx="10" fill="#3c4a5e"/><rect x="675" y="493" width="100" height="60" rx="5" fill="#d5e4cf"/>
<text x="725" y="521" text-anchor="middle" fill="#24332c" style="font-size:24px;font-weight:700">${temp}°C</text>
<text x="725" y="534" text-anchor="middle" fill="#24332c" style="font-size:11px">${label}</text><text x="725" y="547" text-anchor="middle" fill="#4d6357" style="font-size:10px">Tel Aviv</text>
${c.svg}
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
