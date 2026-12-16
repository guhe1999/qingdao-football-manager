import { preview } from 'vite'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const server = await preview({ preview: { host: '127.0.0.1', port: 4194, strictPort: true } })
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(6000)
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
          '.card,.boardTools,.pitch,.buttons,.scoreboard,.resources,.rosterList button',
        ),
      ]
        .filter((el) => el.scrollWidth > el.clientWidth + 2)
        .map((el) => el.className),
    }))
    console.log(name, dims)
    assert.equal(dims.width, dims.viewport)
    assert.deepEqual(dims.overflow, [])
    await page.screenshot({ path: 'test-results/' + name + '.png' })
  }
  const click = async (label) => page.getByRole('button', { name: label, exact: true }).click()
  const read = (selector) => page.locator(selector).innerText()
  const coins = async () => Number((await read('.resources>div:first-child b')).replaceAll(',', ''))
  const goto = async () => page.goto('http://127.0.0.1:4194')
  await goto()
  await page.locator('.setup form').waitFor()
  await shot('create')
  await page.locator('input[maxlength]').fill('市南天泰FC')
  await click('市南')
  await click('创建俱乐部')
  await click('先调整阵容')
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
  await page.setViewportSize({ width: 1440, height: 900 })
  await click('开始比赛（文字直播）')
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
  await click('联赛榜单')
  await shot('league')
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
  const path = await (await download).path()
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
  await page.locator('input[type=file]').setInputFiles(path)
  await click('确认覆盖')
  assert.equal(prior, await coins())
  await page.setViewportSize({ width: 1440, height: 900 })
  for (let round = 2; round <= 14; round++) {
    await click('开始比赛（文字直播）')
    await click('跳过至终场')
    await page.locator('.rewards').waitFor()
    if (round !== 14) await click('返回阵容战术')
  }
  await shot('season')
  console.log('season results', await read('.modal'))
  await click('开启下一赛季')
  await page.waitForTimeout(500)
  await page.reload()
  await click('联赛榜单')
  assert.match(await read('.workspace'), /第 2 赛季/)
  await page.waitForTimeout(200)
  console.log('console/page errors', errors)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.httpServer.close()
}
