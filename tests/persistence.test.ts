import 'fake-indexeddb/auto'
import { del, get, set } from 'idb-keyval'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { newGame } from '../src/engine/leagueScheduler'
import { train } from '../src/engine/progression'
import { draw } from './helpers'
import {anchored} from '../src/state/clock'
import { boot, commit, useGame } from '../src/state/gameStore'
import { repository, SaveConflict, summary } from '../src/state/persistence/indexedDbRepo'

const key = 'qdfm.v1'
const instant=new Date(2026,5,5,15).getTime()
const game = anchored(newGame({ district: '市南', name: '海鸥', colors: ['#00f0fe', '#fef0af'] }, 749),instant)

beforeEach(async () => {
  vi.spyOn(Date,'now').mockReturnValue(instant)
  await del(key)
  useGame.setState(useGame.getInitialState())
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('HTTP 环境只有 getRandomValues，旧 UUID 存档可续写并生成不同修订号', async () => {
  vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
  await set(key, { revision: '814c93fb-aa55-426f-bd02-53c71ec41984', value: game })
  const repo = repository()
  expect(await repo.load()).toEqual(game)
  await repo.save(game)
  const first = (await get(key)).revision
  expect(first).toMatch(/^[0-9a-f]{32}$/)
  await repo.save(null)
  expect((await get(key)).revision).not.toBe(first)
  expect(await repository().load()).toBeNull()
})

it('同一轮事件连续升级、抽卡和切阵，按提交顺序逐笔落盘', async () => {
  const revisions = new Set<string>()
  const balances: number[] = []
  let active = 0,
    peak = 0
  const read = IDBObjectStore.prototype.get
  vi.spyOn(IDBObjectStore.prototype, 'get').mockImplementation(function (this: IDBObjectStore, k) {
    if (this.transaction.mode === 'readwrite') {
      peak = Math.max(peak, ++active)
      this.transaction.addEventListener('complete', () => active--)
    }
    return read.call(this, k)
  })
  vi.stubGlobal('localStorage', {
    setItem(_: string, json: string) {
      const meta = JSON.parse(json)
      revisions.add(meta.revision)
      balances.push(meta.coins)
    },
  })
  await boot()
  const writes = [commit(game)]
  const expected = [game.coins]
  let current = game
  for (let i = 0; i < 8; i++) {
    writes.push(commit((g) => train(g, 0, 'level')))
    current = train(current, 0, 'level')
    expected.push(current.coins)
  }
  for (let i = 0; i < 3; i++) {
    writes.push(commit((g) => draw(g, 'community', 1)!.game))
    current = draw(current, 'community', 1)!.game
    expected.push(current.coins)
  }
  for (let i = 0; i < 40; i++) {
    const formation = i % 2 ? '4-4-2' : '5-3-2'
    writes.push(commit((g) => ({ ...g, formation })))
    expected.push(current.coins)
  }
  expect(useGame.getState().pending).toBe(writes.length)
  await Promise.all(writes)
  expect(peak).toBe(1)
  expect(active).toBe(0)
  expect(balances).toEqual(expected)
  expect(revisions.size).toBe(writes.length)
  const saved = await repository().load()
  expect(saved).toEqual({ ...current, formation: '4-4-2' })
  expect(saved?.roster[0]?.level).toBe(9)
  expect(useGame.getState()).toMatchObject({ pending: 0, game: saved, status: 'ready' })
})

it('两窗口同时提交只有一方成功，另一方不能覆盖新版本或重置墓碑', async () => {
  const a = repository(),
    b = repository()
  await Promise.all([a.load(), b.load()])
  const values = [game, train(game, 0, 'level')]
  const results = await Promise.allSettled([a.save(values[0]!), b.save(values[1]!)])
  const winner = results.findIndex((result) => result.status === 'fulfilled')
  expect(winner).not.toBe(-1)
  expect(results[1 - winner]).toMatchObject({
    status: 'rejected',
    reason: expect.any(SaveConflict),
  })
  await boot()
  expect(useGame.getState().game).toEqual(values[winner])
  const other = repository()
  await other.load()
  await other.save(null)
  await commit((g) => train(g, 0, 'level'))
  expect(useGame.getState()).toMatchObject({ status: 'conflict', pending: 0 })
  expect(useGame.getState().message).toContain('另一窗口')
  expect(await repository().load()).toBeNull()
})

it.each([
  ['QuotaExceededError', '空间不足'],
  ['SecurityError', '禁止访问'],
  ['NotAllowedError', '禁止访问'],
  ['UnknownError', '浏览器存储限制'],
])('写入 %s 时停止后续写入、保留最新内存状态且提示脱敏', async (name, hint) => {
  await boot()
  const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
    throw new DOMException('private', name)
  })
  await Promise.all([commit(game), commit((g) => train(g, 0, 'level'))])
  await commit(null)
  expect(put).toHaveBeenCalledTimes(1)
  expect(useGame.getState()).toMatchObject({
    status: 'storage',
    pending: 0,
    game: train(game, 0, 'level'),
  })
  expect(useGame.getState().message).toContain(hint)
  expect(useGame.getState().message).not.toMatch(/private|另一窗口/)
  expect(await repository().load()).toBeNull()
})

it('put 成功后事务中止，摘要与权威存档均不前移', async () => {
  await boot()
  await commit(game)
  const original = await get(key)
  const setItem = vi.fn()
  vi.stubGlobal('localStorage', { setItem })
  const put = IDBObjectStore.prototype.put
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(function (
    this: IDBObjectStore,
    value,
    k,
  ) {
    const request = put.call(this, value, k)
    request.onsuccess = () => this.transaction.abort()
    return request
  })
  await commit((g) => train(g, 0, 'level'))
  expect(useGame.getState().status).toBe('storage')
  expect(await get(key)).toEqual(original)
  expect(setItem).not.toHaveBeenCalled()
})

it('禁用 localStorage 仍可连续写入、刷新和重置', async () => {
  const denied = () => {
    throw new DOMException('private', 'SecurityError')
  }
  vi.stubGlobal('localStorage', { getItem: denied, setItem: denied, removeItem: denied })
  expect(summary()).toBe('')
  const repo = repository()
  await repo.load()
  const next = train(game, 0, 'level')
  await Promise.all([repo.save(game), repo.save(next)])
  expect(await repository().load()).toEqual(next)
  await repo.save(null)
  expect(await repository().load()).toBeNull()
})

it('读取受限不会当作损坏而允许覆盖，损坏数据仍可显式恢复', async () => {
  await set(key, { revision: 'old', value: { version: 99 } })
  vi.spyOn(IDBObjectStore.prototype, 'get').mockImplementationOnce(() => {
    throw new DOMException('private', 'SecurityError')
  })
  await boot()
  expect(useGame.getState().status).toBe('storage')
  await commit(null)
  await boot()
  expect(useGame.getState().status).toBe('damaged')
  await commit(game)
  expect(await repository().load()).toEqual(game)
})
