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
  if (!day && !gloomy) s += times(45, () => `<circle class="twinkle" style="animation-delay:-${(r() * 4).toFixed(1)}s" cx="${(165 + r() * 510).toFixed(0)}" cy="${(44 + r() * 120).toFixed(0)}" r="${(.6 + r()).toFixed(1)}" fill="#fff"/>`)
  if (!gloomy) s += day
    ? `<g transform="translate(262 92)"><g class="spin">${times(12, i => `<path d="M0-38V-48" transform="rotate(${i * 30})" stroke="#ffd54a" stroke-width="4" stroke-linecap="round"/>`)}</g><circle r="44" fill="#ffe58a" opacity=".35"/><circle r="28" fill="#ffd23f"/></g>`
    : '<circle cx="262" cy="90" r="46" fill="#fff6d0" opacity=".1"/><path d="M272 64a27 27 0 1 0 17 38a22 22 0 1 1-17-38z" fill="#fdf3c8"/>'

  // sea, beach, skyline (the round, square and triangular towers are Azrieli)
  const [sea, sand, far, near, lit] = day
    ? (gloomy ? ['#5d7f8f', '#b9ad93', '#93a3ae', '#6f808d', '#a9b7c0'] : ['#2f8fb8', '#ecd9a8', '#b9cfdb', '#8aa7b9', '#d8e8ef'])
    : ['#16264d', '#4b4a5c', '#2b3563', '#222a50', '#ffd77a']
  s += `<rect x="162" y="208" width="516" height="54" fill="${sea}"/>`
  s += times(9, i => `<path class="drift" style="animation-delay:-${i * .7}s" d="M${170 + (i * 67) % 230} ${214 + i * 4}h${16 + i * 2}" stroke="#fff" stroke-width="1.5" opacity=".35" stroke-linecap="round"/>`)
  s += `<path d="M162 254Q270 244 400 256V262H162z" fill="${sand}"/>`
  s += times(16, i => { const h = 40 + r() * 48; return `<rect x="${372 + i * 20}" y="${(262 - h).toFixed(0)}" width="19" height="${h.toFixed(0)}" fill="${far}"/>` })
  const lights = (x, y, w, h) => { let o = ''; for (let b = y + 7; b < y + h - 6; b += 9) for (let a = x + 4; a < x + w - 5; a += 7) if (day || r() < .5) o += `<rect x="${a}" y="${b}" width="3.5" height="4.5"/>`; return `<g fill="${lit}" opacity="${day ? .6 : .9}">${o}</g>` }
  const tower = (x, y, w, top = '') => `<rect x="${x}" y="${y}" width="${w}" height="${262 - y}" fill="${near}"/>${top}${lights(x, y, w, 262 - y)}`
  s += tower(392, 212, 36) + tower(438, 188, 30) + tower(480, 222, 40)
  s += tower(530, 122, 32, `<ellipse cx="546" cy="122" rx="16" ry="5" fill="${near}"/>`)
  s += tower(570, 138, 30) + tower(608, 152, 28, `<path d="M608 152L636 138V152z" fill="${near}"/>`) + tower(644, 206, 34)
  s += [[196, 40], [226, 30]].map(([x, h]) => `<g transform="translate(${x} 258)"><path d="M0 0Q4-${h / 2} 1-${h}" stroke="${day ? '#7a5b3e' : '#15182c'}" stroke-width="3.5" fill="none"/><g class="palm" style="transform-origin:1px -${h}px" stroke="${day ? '#3f7d4e' : '#17233a'}" stroke-width="3.5" fill="none" stroke-linecap="round">${[[-18, 6], [-15, -7], [0, -12], [16, -6], [19, 7]].map(([a, b]) => `<path d="M1-${h}q${a / 2} ${b - 5} ${a} ${b}"/>`).join('')}</g></g>`).join('')

  const n = { clear: 1, cloudy: 4, overcast: 8, fog: 3, rain: 8, storm: 9 }[kind]
  const tint = day ? (wet ? '#7f8c98' : gloomy ? '#c3ccd1' : '#fff') : (wet ? '#39415c' : '#6a7299')
  s += times(n, i => `<g class="cloud" style="animation-duration:${70 + (i % 4) * 18}s;animation-delay:-${i * 17 + 9}s"><g transform="translate(0 ${58 + (i * 23) % 62}) scale(${(.7 + (i % 3) * .3).toFixed(1)})" fill="${tint}" opacity=".88"><circle cx="24" r="16"/><circle cx="48" cy="-9" r="22"/><circle cx="74" cy="-1" r="17"/><rect x="8" y="-2" width="84" height="18" rx="9"/></g></g>`)
  if (kind === 'fog') s += times(4, i => `<rect class="mist" style="animation-delay:-${i * 3}s" x="120" y="${105 + i * 38}" width="600" height="30" rx="15" fill="${day ? '#fff' : '#9aa2b8'}" opacity=".38"/>`)
  if (kind === 'storm') s += '<g class="bolt"><rect x="162" y="40" width="516" height="222" fill="#dfe6ff" opacity=".55"/><path d="M352 74L326 138H346L330 204L378 122H356L374 74z" fill="#fff3a6"/></g>'
  if (wet) {
    const drops = times(kind === 'storm' ? 95 : 60, () => { const x = (160 + r() * 560).toFixed(0), y = (r() * 222).toFixed(0); return `M${x} ${y}l-4 14M${x} ${+y + 222}l-4 14` })
    s += `<path class="rain" d="${drops}" stroke="#dbeaf6" stroke-width="1.6" opacity=".6" stroke-linecap="round"/>`
    s += times(9, i => `<ellipse class="trickle" style="animation-delay:-${(i * 1.3).toFixed(1)}s" cx="${185 + i * 58}" cy="${50 + (i * 37) % 80}" rx="2" ry="3.5" fill="#eef6fc" opacity=".7"/>`)
  }
  return s
}

// ---------- cat: every pose stands on (0,0) ----------
const FUR = '#17141d', RIM = '#565070'
const fur = `fill="${FUR}" stroke="${RIM}" stroke-width="1.2"`
const limb = (d, w = 9) => `<path d="${d}" fill="none" stroke="${RIM}" stroke-width="${w + 2}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${FUR}" stroke-width="${w}" stroke-linecap="round"/>`
const swing = (cls, ox, oy, body, delay = 0) => `<g class="${cls}" style="transform-origin:${ox}px ${oy}px;animation-delay:-${delay}s">${body}</g>`
const ears = `<path d="M-15-6L-14-24L-3-13zM15-6L14-24L3-13z" ${fur} stroke-linejoin="round"/>`
function head(x, y, face) {
  const eyes = face === 'sleep'
    ? '<path d="M-10 0q3.500 3 7 0M3 0q3.500 3 7 0" stroke="#a79fc0" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
    : '<g class="blink" style="transform-origin:0 -1px"><ellipse cx="-6.500" cy="-1" rx="4" ry="4.600" fill="#f7cf4d"/><ellipse cx="6.500" cy="-1" rx="4" ry="4.600" fill="#f7cf4d"/><ellipse cx="-6.500" cy="-1" rx="1.400" ry="4" fill="#111"/><ellipse cx="6.500" cy="-1" rx="1.400" ry="4" fill="#111"/></g>'
  return `<g transform="translate(${x} ${y})">${ears}<path d="M-12-10L-12-18L-6-13zM12-10L12-18L6-13z" fill="#7a5266"/><ellipse rx="17" ry="14.500" ${fur}/><path d="M-14-8Q0-19 14-8L10 6H-10z" fill="${FUR}"/>${eyes}<path d="M-2 5h4l-2 2.500z" fill="#d98a9c"/><path d="M-10 6l-13-2M-10 8l-12 3M10 6l13-2M10 8l12 3" stroke="#8d86a6" stroke-width=".8"/></g>`
}
const POSES = {
  // sprawled on top of the monitor, tail dangling over the screen
  lie: () => swing('tail', 44, -8, limb('M42-9C62-6 50 16 53 36S42 62 50 72', 8))
    + `<g class="breathe"><path d="M-46 0C-56-24-24-36 6-35C38-34 55-20 50 0z" ${fur}/></g>`
    + `<path d="M20-3C18-20 40-24 46-8" fill="none" stroke="${RIM}" stroke-width="1.2"/>`
    + swing('paw', -22, -3, limb('M-22-4V13')) + limb('M-52-3H-36', 8) + head(-42, -23),
  // curled up asleep
  curl: () => `<g class="breathe"><path d="M-44 0C-54-30-20-42 6-40C38-38 52-16 42 0z" ${fur}/></g>`
    + head(-24, -15, 'sleep') + limb('M42-9C40 0 10-2-10-3', 8)
    + [0, 1, 2].map(i => `<text class="zzz" style="animation-delay:-${i}s" x="-8" y="-40" font-size="${12 + i * 3}">z</text>`).join(''),
  walk: () => swing('tail', -32, -40, limb('M-32-39C-52-42-46-64-56-76', 7))
    + swing('leg', -20, -26, limb('M-20-26L-23-5'), .4) + swing('leg', 24, -26, limb('M24-26L22-5'), 0)
    + `<path d="M-36-30C-38-52-14-48 4-47C24-47 38-48 37-32C36-16 20-18 0-18C-18-18-34-14-36-30z" ${fur}/>`
    + swing('leg', -27, -26, limb('M-27-26L-28-5'), 0) + swing('leg', 28, -26, limb('M28-26L28-5'), .4)
    + head(42, -50),
  jump: () => limb('M-34-32C-56-34-62-26-76-32', 7) + limb('M-28-24L-50-10') + limb('M30-26L54-16') + limb('M-24-22L-42-5') + limb('M26-24L48-9')
    + `<path d="M-40-28C-38-44-10-42 6-42C28-43 42-40 40-28C36-16 16-17-4-17C-26-16-40-16-40-28z" ${fur}/>` + head(48, -36),
  // from behind, watching the weather
  sit: () => swing('tail', 14, -5, limb('M14-6C38-4 34 16 27 34', 8))
    + `<path d="M-25 0C-34-30-15-56 0-56C15-56 34-30 25 0z" ${fur}/>`
    + swing('look', 0, -56, `<g transform="translate(0 -62)">${ears}<ellipse rx="17" ry="15" ${fur}/><path d="M-13-8Q0-19 13-8L10 8H-10z" fill="${FUR}"/></g>`),
}

// The cat's loop: [pose, seconds, fromX, fromY, toX, toY]. Edit this list to change its routine.
export const ROUTINE = [
  ['lie', 16, 470, 337],
  ['jump', .9, 480, 337, 650, 574],
  ['walk', 7.5, 650, 574, 192, 574],
  ['curl', 14, 188, 574],
  ['jump', .9, 192, 574, 255, 279],
  ['walk', 5, 255, 279, 560, 279],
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
  const [drape, drape2] = day ? ['#e08a6d', '#c87257'] : ['#a4596a', '#874657']
  const trim = day ? '#fbfaf5' : '#c9cbe0'
  const curtain = `<path d="M92 22H176C174 110 168 200 146 300H92z" fill="${drape}"/><path d="M112 22Q112 180 108 300M136 22Q136 180 126 300M158 22Q156 170 140 300" stroke="${drape2}" stroke-width="4" fill="none"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">
<title>${esc(`Tel Aviv now: ${temp}°C, ${label}. A black cat roams a desk where ${user}'s recent commits scroll by.`)}</title>
<style>
text{font:12px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.zzz{fill:#fff;opacity:0;font-weight:700;animation:zzz 3s linear infinite}
.tail{animation:sway 3.2s ease-in-out infinite alternate}.look{animation:look 6s ease-in-out infinite}
.leg{animation:leg .4s ease-in-out infinite alternate}.paw{animation:paw 4s ease-in-out infinite}
.breathe{animation:breathe 3.4s ease-in-out infinite}.blink{animation:blink 4.5s infinite}
.twinkle{animation:twinkle 4s ease-in-out infinite}.spin{animation:spin 50s linear infinite}
.cloud{animation:cloud 80s linear infinite}.drift{animation:drift 5s ease-in-out infinite alternate}
.palm{animation:palm 3s ease-in-out infinite alternate}.rain{animation:rain ${kind === 'storm' ? .45 : .7}s linear infinite}
.trickle{animation:trickle 11s ease-in infinite}.mist{animation:mist 12s ease-in-out infinite alternate}
.bolt{opacity:0;animation:bolt 7s linear infinite}.steam{animation:steam 3s ease-out infinite}
@keyframes zzz{0%{opacity:0;transform:none}25%{opacity:.9}100%{opacity:0;transform:translate(20px,-34px)}}
@keyframes sway{from{transform:rotate(-9deg)}to{transform:rotate(10deg)}}
@keyframes look{0%,35%,100%{transform:none}50%,80%{transform:translateX(-4px) rotate(-9deg)}}
@keyframes leg{from{transform:rotate(-22deg)}to{transform:rotate(22deg)}}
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
<clipPath id="crt"><rect x="259" y="370" width="322" height="146"/></clipPath>
</defs>
<g clip-path="url(#room)">
<rect width="${W}" height="${H}" fill="url(#wall)"/>
<rect y="652" width="${W}" height="28" fill="${wood3}"/><rect y="640" width="${W}" height="12" fill="${trim}"/>

<rect x="150" y="28" width="540" height="246" rx="4" fill="${trim}"/>
<g clip-path="url(#glass)">${view(weather)}<path d="M190 262L300 40H350L240 262zM262 262L372 40H386L276 262z" fill="#fff" opacity=".08"/></g>
<rect x="415" y="40" width="10" height="222" fill="${trim}"/>
${curtain}<g transform="translate(${W} 0) scale(-1 1)">${curtain}</g>
<rect x="80" y="14" width="680" height="8" rx="4" fill="${wood3}"/><circle cx="80" cy="18" r="8" fill="${wood3}"/><circle cx="760" cy="18" r="8" fill="${wood3}"/>
<rect x="136" y="272" width="568" height="14" rx="3" fill="${trim}"/><rect x="142" y="286" width="556" height="5" fill="#000" opacity=".12"/>

<rect x="62" y="590" width="20" height="66" fill="${wood3}"/><rect x="758" y="590" width="20" height="66" fill="${wood3}"/>
<path d="M52 548H788L816 582H24z" fill="${wood}"/><rect x="24" y="582" width="792" height="16" rx="3" fill="${wood2}"/>

<rect x="402" y="530" width="36" height="28" fill="#bdb7a8"/><rect x="358" y="553" width="124" height="9" rx="4" fill="#d6d0c0"/>
<rect x="245" y="336" width="350" height="198" rx="12" fill="#ece6d8"/><rect x="245" y="524" width="350" height="10" rx="5" fill="#cfc8b8"/>
<rect x="259" y="350" width="322" height="166" rx="4" fill="#26365a"/><rect x="259" y="350" width="322" height="20" rx="4" fill="#1a2744"/>
<circle cx="271" cy="360" r="3.500" fill="#ff6b5e"/><circle cx="282" cy="360" r="3.500" fill="#f7cf4d"/><circle cx="293" cy="360" r="3.500" fill="#5fcf80"/>
<text x="306" y="364" fill="#b9c6e0">${esc(cut(user, 24))} $ git log</text>
<g clip-path="url(#crt)">${screen(commits)}</g>
<circle cx="578" cy="525" r="2.500" fill="#5fcf80"/>
<path d="M330 565H510L518 576H322z" fill="#ece6d8"/><path d="M334 568.500H506M330 572.500H510" stroke="#aaa392" stroke-width="2" stroke-dasharray="8 3"/>

${dark ? '<circle cx="120" cy="505" r="135" fill="url(#glow)"/>' : ''}
<path d="M84 558L64 488L104 446" stroke="#3c4a5e" stroke-width="5" fill="none" stroke-linejoin="round" stroke-linecap="round"/><rect x="60" y="554" width="50" height="8" rx="4" fill="#3c4a5e"/>
<path d="M92 434L122 452L112 476L76 454z" fill="#e8b04a" stroke-linejoin="round"/>
${dark ? '<circle cx="104" cy="474" r="13" fill="#fff2c4"/><path d="M92 434L122 452L112 476L76 454z" fill="#e8b04a"/>' : ''}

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
