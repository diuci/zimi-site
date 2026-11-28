// 每日一谜的选谜与种子。客户端与 tools/ 共用这一份。
//
// 每日题机械件保留在本站业务模块：统一核心 1.0.0 只负责外壳/主题/导航/SEO，
// 不含题库算法。实现与历史 core/daily.mjs 一致，避免改题或破坏冻结回放。
export const DAY_MS = 86400000
export function dayKey(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return y + '-' + m + '-' + day
}
export function parseDayKey(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''))
  if (!m) return null
  const y = Number(m[1]), mo = Number(m[2]), day = Number(m[3])
  if (mo < 1 || mo > 12 || day < 1 || day > 31) return null
  const dt = new Date(y, mo - 1, day)
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === day ? dt : null
}
export function djb2(str) {
  let h = 5381
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0
  return h
}
export function mulberry32(seed) {
  const a = seed >>> 0
  return function () {
    let t = (a + 0x6d2b79f5) | 0
    t = Math.imul(t ^ (t >>> 15), 1 | t)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function pickFromPool(pool, day, salt) {
  if (!Array.isArray(pool) || !pool.length) throw new Error('每日题池是空的（' + salt + ' ' + day + '）')
  return pool[Math.floor(mulberry32(djb2(salt + ':' + day))() * pool.length)]
}
function frozenRecord(history, day, getChar) {
  if (!history || !Array.isArray(history.days)) return null
  const hit = history.days.find(x => x.day === day)
  if (!hit) return null
  const cur = getChar(hit.id)
  if (cur) return { char: cur, frozen: true }
  const ghost = (history.ghosts || {})[hit.id]
  if (ghost) return { char: Object.assign({ ghost: true }, ghost), frozen: true }
  throw new Error(day + ' 冻在记录里，指向「' + hit.id + '」，可词库与幽灵记录里都没有这个字')
}
// 按**谜种轮转**（PLAN-猜谜站 §4.1）——谜种分布极不均（增损 45、离合 1），
// 纯随机会让增损反复出现、离合几乎抽不到。先按「天序号 mod 现有谜种数」
// 定谜种，类内再用日期种子取谜。
// 谜种顺序用内容仓 validate.py 的合法集顺序（CANON_TYPES），保证跨端一致。
//
// 已经发出去的日子记在 corpus.json 的 history 里，回放一律按那份记录走
// （core 的 frozenFor 铁律：记录钉了 id 就按记录走，词库怎么变都不换谜）。

// 与内容仓 tools/validate.py 的 TYPES 同源同序（改那边必须同步这边）
export const CANON_TYPES = ['拆字', '会意', '谐音', '增损', '离合', '典故', '象形', '方位', '数字', '当代']

/** 快照里实际有谜的谜种，按 CANON_TYPES 的顺序排。 */
export function presentTypes(riddles) {
  const have = new Set(riddles.map((r) => r.type))
  return CANON_TYPES.filter((t) => have.has(t))
}

/** 当天玩哪一谜：谜种轮转 + 类内日期种子（salt 用本站名——不与别站同题）。
 *  riddles 顺序必须稳定（sync 按谜种/难度/id 排）。 */
export function pickDaily(riddles, day) {
  if (!riddles.length) throw new Error('谜库快照是空的')
  const types = presentTypes(riddles)
  if (!types.length) throw new Error('谜库快照里没有合法谜种')
  const dayIdx = Math.floor(Date.parse(day + 'T00:00:00') / DAY_MS)
  const type = types[dayIdx % types.length]
  const pool = riddles.filter((r) => r.type === type)
  const riddle = pickFromPool(pool, day, 'zimi-daily')
  return { riddle, type, day }
}

/** 这一天冻在记录里吗？冻结记录优先于当前谜库。 */
export function frozenFor(corpus, day) {
  const f = frozenRecord(
    Array.isArray(corpus) ? null : corpus.history,
    day,
    (id) => {
      const all = Array.isArray(corpus) ? corpus : corpus.riddles
      return all.find((r) => r.id === id)
    },
  )
  return f ? { riddle: f.char, frozen: true } : null
}

/** 一个可玩的题面：冻结优先，未冻结按轮转摇。CI 回放与客户端走同一条路。 */
export function puzzleFor(corpus, day) {
  const riddles = Array.isArray(corpus) ? corpus : corpus.riddles
  if (!riddles || !riddles.length) throw new Error('谜库快照是空的')
  const frozen = frozenFor(corpus, day)
  const picked = frozen || pickDaily(riddles, day)
  return { riddle: picked.riddle, day, frozen: !!frozen }
}
