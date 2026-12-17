import { preview } from 'vite'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const port = Number(process.env.PREVIEW_PORT || 4195)
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) errors.push(m.text())
  })
  await mkdir('test-results', { recursive: true })
  const shot = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0))
    const dims = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
      height: document.body.scrollHeight,
      overflow: [
        ...document.querySelectorAll(
          '.card,.boardTools,.pitch,.buttons,.scoreboard,.resources,.rosterList button,.topbar',
        ),
      ]
        .filter((el) => el.scrollWidth > el.clientWidth + 2)
        .map((el) => el.className),
    }))
    console.log(name, dims)
    assert.equal(dims.width, dims.viewport, `${name}: horizontal overflow`)
    assert.deepEqual(dims.overflow, [], `${name}: element overflow`)
    await page.screenshot({ path: 'test-results/' + name + '.png' })
  }
  const click = async (label) => page.getByRole('button', { name: label, exact: true }).click()
  const read = (selector) => page.locator(selector).innerText()
  const coins = async () => Number((await read('.resources>div:first-child b')).replaceAll(',', ''))
  const goto = async () => page.goto(`http://127.0.0.1:${port}`)

  await goto()
  await page.locator('.setup form').waitFor()
  // 1. 副标题、页面标题、默认队名与区市联动、24 队防撞名
  assert.equal(await page.title(), '青岛足球经理 · 岛城绿茵传奇')
  assert.match(await read('.setupTitle'), /岛城绿茵传奇/)
  assert.match(await read('.setupTitle'), /从青岛丙级联赛出发/)
  const nameInput = page.locator('input[maxlength]')
  assert.equal(await nameInput.inputValue(), '市南新军FC')
  await shot('create')

  await click('崂山')
  assert.equal(await nameInput.inputValue(), '崂山新军FC')
  await nameInput.fill('自定义海风FC')
  await click('市南')
  assert.equal(await nameInput.inputValue(), '自定义海风FC')
  await nameInput.fill('')
  await click('西海岸新区')
  assert.equal(await nameInput.inputValue(), '西海岸新区新军FC')
  await click('市南')
  assert.equal(await nameInput.inputValue(), '市南新军FC')
  await nameInput.fill('市南栈桥')
  assert.match(await read('.setup form'), /已有同名俱乐部/)
  assert.equal(await page.getByRole('button', { name: '创建俱乐部', exact: true }).isDisabled(), true)
  await nameInput.fill('市南新军FC')
  await click('创建俱乐部')
  await click('先调整阵容')

  // 2. 顶栏副标题与第 1 轮主场德比（市南栈桥）
  assert.match(await read('.brand'), /岛城绿茵传奇/)
  assert.match(await read('.intel'), /市南栈桥/)
  assert.match(await read('.intel'), /主场 \+3%/)

  await click('4-4-2')
  await click('防守反击')
  await click('4-3-3')
  await click('传控渗透')
  await page.locator('.pitch .card').first().click()
  await page.locator('.bench .card').first().click()
  await click('一键最优上阵')
  await shot('lineup')

  await page.setViewportSize({ width: 1280, height: 800 })
  for (const f of ['5-3-2', '4-2-3-1', '3-5-2', '4-5-1']) {
    await click(f)
    await click('一键最优上阵')
    await shot('desktop-' + f)
  }

  await page.setViewportSize({ width: 390, height: 844 })
  await click('5-3-2')
  await click('一键最优上阵')
  await shot('mobile')
  const checkCards = async () => {
    const cards = await page
      .locator('.pitch .card')
      .evaluateAll((list) => list.map((el) => el.getBoundingClientRect().toJSON()))
    assert.equal(cards.length, 11)
    for (const [i, a] of cards.entries())
      for (const b of cards.slice(i + 1))
        assert(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top)
  }
  await checkCards()
  await click('4-2-3-1')
  await checkCards()
  await click('4-3-3')
  await click('一键最优上阵')

  // 3. 第 1 轮德比直播（含 6x 速度验证）
  await page.setViewportSize({ width: 1440, height: 900 })
  await click('开始比赛（文字直播）')
  assert.match(await read('.scoreboard'), /市南栈桥/)
  await click('暂停')
  const t = await read('.clock')
  await page.waitForTimeout(100)
  assert.equal(t, await read('.clock'))
  await page.evaluate(() => {
    document.querySelectorAll('.buttons button')[3].addEventListener(
      'click',
      () => {
        const before = window.performance.now()
        const observer = new window.MutationObserver(() => {
          if (document.querySelector('.rewards')) {
            window.elapsed = window.performance.now() - before
            observer.disconnect()
          }
        })
        observer.observe(document.body, { childList: true, subtree: true })
      },
      { once: true },
    )
  })
  await page.locator('.buttons button').nth(3).click()
  await page.waitForTimeout(7900)
  await shot('live')
  await page.locator('.rewards').waitFor()
  const elapsed = await page.evaluate(() => window.elapsed)
  console.log('6x elapsed', Math.round(elapsed), await read('.modal'))
  assert(elapsed < 10000)
  await click('返回阵容战术')
  assert((await coins()) >= 3800)

  // 4. 榜单 9 队与轮空展示
  await click('联赛榜单')
  assert.equal(await page.locator('tbody tr').count(), 9)
  assert.match(await read('table'), /市南栈桥/)
  assert.match(await read('.byeRow'), /本轮轮空：/)
  await shot('league')

  // 5. 球探、养成、持久化与市场
  await click('球探招募')
  await shot('scout')
  await page.locator('.scout').nth(1).locator('.primary').click()
  assert.match(await read('.modal'), /林海峰/)
  await click('继续招募')
  await page.locator('.scout').first().locator('.primary').click()
  await click('继续招募')
  await click('球员养成')
  assert.match(await read('.detail'), /等级 2/)
  await page.locator('.detail .primary').click()
  assert.match(await read('.detail'), /等级 3/)
  await shot('academy')
  const saved = await coins()
  await page.waitForTimeout(200)
  await page.reload()
  await click('球员养成')
  assert.equal(await coins(), saved)
  assert.match(await read('.detail'), /等级 3/)
  await click('转会市场')
  await shot('market')
  await page.locator('.workspace .secondary').click()

  // 6. 手机端全页面 + 回放 + 导出 v2
  await page.setViewportSize({ width: 390, height: 844 })
  for (const [i, s] of ['备战大厅', '联赛榜单', '球探招募', '转会市场', '球员养成'].entries()) {
    await click(s)
    await shot('phone-' + i)
  }
  await click('联赛榜单')
  const prior = await coins()
  await page.locator('.reports button').first().click()
  await shot('phone-live')
  await click('跳过至终场')
  await click('返回联赛榜单')
  assert.equal(prior, await coins())
  await click('存档设置')
  const download = page.waitForEvent('download')
  await click('导出存档')
  const v2ExportPath = await (await download).path()

  // 长队名与导入 v2 恢复
  await click('重置游戏')
  await click('确认删除全部进度')
  await page.locator('input[maxlength]').fill('西海岸新区金色海湾足球俱乐部')
  await click('西海岸新区')
  await click('创建俱乐部')
  await click('先调整阵容')
  await shot('long-name')
  await click('开始比赛（文字直播）')
  await shot('long-live')
  await click('跳过至终场')
  await click('返回阵容战术')
  await click('存档设置')
  await page.locator('input[type=file]').setInputFiles(v2ExportPath)
  await click('确认覆盖')
  assert.equal(prior, await coins())

  // 7. 推进至第 6 轮轮空，验证轮空面板、手机窄屏与轮空小结 Modal
  await page.setViewportSize({ width: 1440, height: 900 })
  await click('阵容战术')
  await click('一键最优上阵')
  for (let round = 2; round <= 5; round++) {
    await click('开始比赛（文字直播）')
    await click('跳过至终场')
    await page.locator('.rewards').waitFor()
    await click('返回阵容战术')
  }
  assert.match(await read('.clubInfo'), /第6轮（轮空）/)
  assert.match(await read('.intel'), /本轮轮空休整/)
  assert.equal(await page.locator('.byeFixtures .fixture').count(), 4)
  await shot('bye-panel')

  await page.setViewportSize({ width: 390, height: 844 })
  await shot('mobile-bye')

  await page.setViewportSize({ width: 1440, height: 900 })
  const coinsBeforeBye = await coins()
  await click('推进本轮（轮空休整）')
  await page.locator('.modal').waitFor()
  assert.match(await read('.modal'), /本轮轮空小结/)
  assert.match(await read('.modal'), /轮空休整（\+0 币）/)
  assert.match(await read('.modal'), /免费 \+1/)
  assert.match(await read('.modal'), /已免费刷新/)
  assert.equal(await page.locator('.byeModalFixtures .fixture').count(), 4)
  assert.equal(await coins(), coinsBeforeBye)
  await shot('bye-modal')
  await click('继续备战')
  assert.match(await read('.clubInfo'), /第7轮/)

  // 8. 跑完第 7..18 轮（含第 15 轮轮空与 16 轮查看乙级 14 轮完赛提示）
  for (let round = 7; round <= 18; round++) {
    if (round === 15) {
      assert.match(await read('.clubInfo'), /第15轮（轮空）/)
      await click('推进本轮（轮空休整）')
      await page.locator('.modal').waitFor()
      await click('继续备战')
      // 第 16 轮切榜单看乙级，验证钳制到 14 轮 + 「本组 14 轮已完赛」提示
      await click('联赛榜单')
      await click('青岛乙级')
      assert.match(await read('.workspace'), /第 14 轮/)
      assert.match(await read('.workspace'), /本组 14 轮已完赛/)
      await shot('league-b-finished')
      await click('阵容战术')
      continue
    }
    await click('开始比赛（文字直播）')
    await click('跳过至终场')
    await page.locator('.rewards').waitFor()
    if (round !== 18) await click('返回阵容战术')
  }
  await shot('season')
  console.log('season results', await read('.modal'))
  await click('开启下一赛季')
  await page.waitForTimeout(400)
  await page.reload()
  await click('联赛榜单')
  assert.match(await read('.workspace'), /第 2 赛季/)
  await shot('season2-promoted')

  // 9. 验证旧版 v1 .qdfm.json 文件导入恢复与 8/8/8 过渡展示
  const v1Sample = {
    version: 1,
    seed: 749,
    club: {
      name: '旧档海鸥FC',
      district: '市南',
      colors: ['#1962b9', '#efb345'],
      stadium: '天泰体育场',
    },
    season: 1,
    round: 1,
    divisions: [
      [0, 1, 2, 3, 4, 5, 6, 7],
      [8, 9, 10, 11, 12, 13, 14, 15],
      [16, 17, 18, 19, 20, 21, 22, 23],
    ],
    results: [],
    reports: [],
    roster: [
      { name: '徐峰', role: 'ATK', grade: 'R', base: 46, level: 1, stars: 1, spent: 0, skill: '' },
      { name: '林浩', role: 'ATK', grade: 'SR', base: 49, level: 1, stars: 1, spent: 0, skill: '碧海凌空' },
      { name: '郑阳', role: 'ATK', grade: 'R', base: 44, level: 1, stars: 1, spent: 0, skill: '' },
      { name: '张宇', role: 'MID', grade: 'R', base: 43, level: 1, stars: 1, spent: 0, skill: '' },
      { name: '陈涛', role: 'MID', grade: 'N', base: 40, level: 1, stars: 1, spent: 0, skill: '' },
      { name: '周凯', role: 'MID', grade: 'N', base: 38, level: 1, stars: 1, spent: 0, skill: '' },
      { name: '李明', role: 'DEF', grade: 'N', base: 37, level: 1, stars: 1, spent: 0, skill: '' },
      { name: '王磊', role: 'DEF', grade: 'N', base: 36, level: 1, stars: 1, spent: 0, skill: '' },
      { name: '赵航', role: 'DEF', grade: 'N', base: 36, level: 1, stars: 1, spent: 0, skill: '' },
      { name: '孙翔', role: 'DEF', grade: 'N', base: 35, level: 1, stars: 1, spent: 0, skill: '' },
      { name: '吴越', role: 'GK', grade: 'N', base: 38, level: 1, stars: 1, spent: 0, skill: '' },
      { name: '杨帆', role: 'ATK', grade: 'N', base: 37, level: 1, stars: 1, spent: 0, skill: '' },
      { name: '于洋', role: 'MID', grade: 'N', base: 36, level: 1, stars: 1, spent: 0, skill: '' },
      { name: '高山', role: 'DEF', grade: 'N', base: 35, level: 1, stars: 1, spent: 0, skill: '' },
      { name: '黄健', role: 'GK', grade: 'N', base: 34, level: 1, stars: 1, spent: 0, skill: '' },
      { name: '马超', role: 'MID', grade: 'N', base: 36, level: 1, stars: 1, spent: 0, skill: '' },
    ],
    formation: '4-3-3',
    style: '传控渗透',
    coins: 3000,
    badges: 0,
    free: 0,
    market: [],
    refreshes: 0,
    pity: { elite: 0, orange: 0, legend: 0 },
    captain: false,
    milestones: [false, false, false],
    award: null,
  }
  const v1Path = join('test-results', 'legacy-v1.qdfm.json')
  await writeFile(v1Path, JSON.stringify(v1Sample))
  await click('存档设置')
  await page.locator('input[type=file]').setInputFiles(v1Path)
  await click('确认覆盖')
  await page.waitForTimeout(200)
  const dismissGuide = page.getByRole('button', { name: '先调整阵容', exact: true })
  if (await dismissGuide.isVisible()) await dismissGuide.click()
  assert.match(await read('.clubInfo'), /旧档海鸥FC/)
  await click('联赛榜单')
  assert.equal(await page.locator('tbody tr').count(), 8)
  await shot('v1-import')

  await page.waitForTimeout(200)
  console.log('console/page errors', errors)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.httpServer.close()
}
