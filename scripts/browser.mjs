import { preview } from 'vite'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { Buffer } from 'node:buffer'

const qaDir = process.env.QA_SHOT_DIR || ''
const server = await preview({ preview: { host: 'localhost', port: 4286, strictPort: true } })
let browser
const elapsedByViewport = {}
try {
  browser = await chromium.launch()
  if (qaDir) await mkdir(qaDir, { recursive: true })

  for (const [width, height] of [
    [375, 667],
    [390, 844],
    [1280, 800],
    [1440, 900],
  ]) {
    const isMobile = width < 850
    const folder = 'test-results/' + width + 'x' + height
    await mkdir(folder, { recursive: true })
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: isMobile })
    page.setDefaultTimeout(7000)
    const errors = [],
      evidence = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
    })
    page.on('console', (m) => {
      if (['error', 'warning'].includes(m.type())) errors.push(m.text())
    })
    await page.addInitScript(() => {
      // Seed only the initial team. Leave the storage revision generator untouched.
      const original = window.crypto.getRandomValues.bind(window.crypto)
      window.crypto.getRandomValues = (a) =>
        a instanceof Uint32Array && a.length === 1 ? a.fill(0) : original(a)
      const buses = []
      window.probe = { notes: 0, tracks: [], animations: [] }
      const getGain = window.AudioContext.prototype.createGain
      window.AudioContext.prototype.createGain = function () {
        const node = getGain.call(this)
        if (buses.length < 3) buses.push(node.gain)
        return node
      }
      const target = window.AudioParam.prototype.setTargetAtTime
      window.AudioParam.prototype.setTargetAtTime = function (...args) {
        if (args[0] > 0 && buses.indexOf(this) < 2) window.probe.tracks.push(buses.indexOf(this))
        return target.apply(this, args)
      }
      const start = window.OscillatorNode.prototype.start
      window.OscillatorNode.prototype.start = function (...args) {
        window.probe.notes++
        return start.apply(this, args)
      }
      document.addEventListener('animationstart', (e) =>
        window.probe.animations.push(e.animationName),
      )
    })

    const loc = (s, opts) => page.locator(s, opts)
    const button = (name) => page.getByRole('button', { name, exact: true })
    const click = (name) => button(name).click()
    const speedMenuBtn = (name) => loc('.speedMenu').getByRole('button', { name, exact: true })
    const openSpeedMenu = async () => {
      await loc('.speedBadge').click()
      await loc('.speedMenu').waitFor()
    }
    const pickSpeedAction = async (name) => {
      await openSpeedMenu()
      await speedMenuBtn(name).click()
    }
    const saveQaShot = async (qaName) => {
      if (!qaDir) return
      await page.screenshot({ path: qaDir + '/' + qaName + '.png' })
    }

    const shot = async (name, qaName = '') => {
      const metrics = await page.evaluate(() => {
        const { innerWidth: w, innerHeight: h } = window
        const root = document.querySelector('.overlay') ?? document.body
        const issues = []
        for (const el of root.querySelectorAll(
          'button,.panel,.workspace,.boardTools,.topbar,.pitch,.tr,.live,.card,.scout,.feed article,.roster,.market,.setup,.benchHead,.subbar,.ladderRow,.rivals article,.arenaRange,.compBar,.academyHead,.tierItem,.formCard,.styleCard,.speedMenu,.onboardBanner',
        )) {
          const r = el.getBoundingClientRect()
          if (
            !r.width ||
            !r.height ||
            el.closest('.bench,.chips,.compScroll,.codexScroll,.playerDetailPane')
          )
            continue
          if (
            r.top < -0.5 ||
            r.bottom > h + 0.5 ||
            r.left < -0.5 ||
            r.right > w + 0.5 ||
            el.scrollHeight > el.clientHeight + 2 ||
            el.scrollWidth > el.clientWidth + 2
          )
            issues.push([
              el.className,
              el.textContent.slice(0, 15),
              r.top,
              r.bottom,
              el.scrollHeight - el.clientHeight,
              el.scrollWidth - el.clientWidth,
            ])
          if (
            el.tagName === 'BUTTON' &&
            !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          )
            issues.push(['covered', el.textContent])
        }
        const cards = Array.from(
          root.querySelectorAll(
            '.pitch .card,.roster button,.market article,.tr,.scout,.ladderRow,.rivals article,.formCard,.styleCard,.tierItem',
          ),
        ).map((el) => el.getBoundingClientRect())
        cards.forEach((a, i) => {
          for (const b of cards.slice(i + 1))
            if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
              issues.push('overlap')
        })
        return {
          width: Math.max(document.body.scrollWidth, document.documentElement.scrollWidth),
          height: Math.max(document.body.scrollHeight, document.documentElement.scrollHeight),
          issues,
        }
      })
      await page.screenshot({ path: folder + '/' + name + '.png' })
      if (qaName) await saveQaShot(qaName)
      evidence.push({ name, ...metrics })
      console.log(width, name, metrics)
      assert.ok(metrics.height <= height && metrics.width <= width)
      assert.deepEqual(metrics.issues, [])
      assert.deepEqual(errors, [])
    }

    const exportSave = async () => {
      const download = page.waitForEvent('download')
      await click('导出存档')
      return JSON.parse(await readFile(await (await download).path(), 'utf8'))
    }
    const restore = async (save) => {
      await loc('input[type=file]').setInputFiles({
        name: 'save.qdfm.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(save)),
      })
      await click('确认覆盖')
      await loc('.workspace').waitFor()
    }

    // 1. Setup page + Ten-District Stadium Card + Anti-Clash Colors
    await page.goto(server.resolvedUrls.local[0])
    await loc('.setup form').waitFor()
    const distBoxes = await loc('.districts button').evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect().height),
    )
    assert.ok(
      distBoxes.every((bh) => bh >= 35.5),
      'all 10 district buttons must meet >=36px hit target',
    )
    if (!isMobile) {
      assert.ok(await loc('.setupRight').isVisible(), 'desktop setup must render 2-col stadium card')
      assert.match(await loc('.setupRight').innerText(), /天泰体育场/)
    }
    // Switching district updates stadium & anti-clash color before manual touch
    await loc('.districts button', { hasText: '城阳' }).click()
    if (!isMobile) assert.match(await loc('.setupRight').innerText(), /青春足球场/)
    else assert.match(await loc('.mobileStadiumCard').innerText(), /青春足球场/)
    await loc('.districts button', { hasText: '市南' }).click()
    assert.match(await loc('.districtCard').innerText(), /百年老天泰/)
    const shinanSwatchBg = await loc('.colorTrigger .swatchPair i')
      .first()
      .evaluate((el) => window.getComputedStyle(el).backgroundColor)
    assert.equal(shinanSwatchBg, 'rgb(230, 81, 0)', 'Shinan default primary must be #e65100 anti-clash')

    const createQa =
      width === 1280 ? '01_create_desktop_1280' : width === 390 ? '02_create_mobile_390' : width === 375 ? '03_create_mobile_375' : ''
    await shot('create', createQa)

    await loc('.colorTrigger').click()
    await loc('.colorModal').waitFor()
    await shot('color-modal')
    await page.getByRole('button', { name: /海牛橙蓝/ }).click()
    await page.getByRole('button', { name: /海牛焰橙白/ }).click()
    await click('完成配色')
    await loc('input[maxlength]').fill('青岛海牛')
    assert.ok(await button('创建俱乐部').isDisabled())
    assert.match(await loc('.disclaimer').innerText(), /非商业球迷致敬/)
    await loc('input[maxlength]').fill('市南新军FC')
    if (isMobile) await button('创建俱乐部').tap()
    else await click('创建俱乐部')
    await loc('.table').waitFor()

    // 2. League page + Onboarding Banner + Horizontal Duel + Topbar Quick Mute
    assert.ok(await loc('nav button.current').innerText().then((t) => t.includes('赛事')))
    assert.ok(await loc('.tabs button.active').innerText().then((t) => t.includes('联赛')))
    assert.equal(await loc('.tiers').count(), 0, 'top standalone .tiers bar must be removed')
    assert.match(await loc('.tierPill').innerText(), /青丙/)

    // Verify onboarding banner shows Qingdao tone, navigates to Scout, and dismisses cleanly
    await loc('.onboardBanner').waitFor()
    assert.match(await loc('.onboardBanner').innerText(), /老队长/)
    await loc('.obGoBtn').click()
    await loc('.scouts').waitFor()
    await click('赛事')
    await loc('.onboardBanner').waitFor()

    // Verify topbar club name not truncated & mobile touch targets >= 36px
    const clubNameClip = await loc('.identity b').evaluate((el) => el.scrollWidth - el.clientWidth)
    assert.ok(clubNameClip <= 1, 'club name 市南新军FC must not truncate in topbar')
    if (isMobile) {
      const topbarBtnHeights = await loc('.topbar button').evaluateAll((els) =>
        els.map((e) => e.getBoundingClientRect().height),
      )
      assert.ok(
        topbarBtnHeights.every((bh) => bh >= 35.5),
        'mobile topbar resource/mute/settings buttons must be >=36px',
      )
    }
    // Test quick mute in topbar
    await click('静音')
    await click('取消静音')

    // Verify horizontal duel on both desktop and mobile
    const duelTeamBoxes = await loc('.duel .duelTeam').evaluateAll((els) =>
      els.map((e) => e.getBoundingClientRect()),
    )
    assert.equal(duelTeamBoxes.length, 2)
    assert.ok(
      duelTeamBoxes[0].x + duelTeamBoxes[0].width <= duelTeamBoxes[1].x + 2,
      'duel teams must sit horizontally side by side',
    )

    const prepBox = await loc('.prepCol').boundingBox()
    const compBox = await loc('.competition').boundingBox()
    if (isMobile) {
      assert.ok(
        prepBox.height > compBox.height,
        'prep hero card should be taller than competition panel on mobile',
      )
      const scrollInfo = await loc('.compScroll').evaluate((el) => {
        const before = {
          scrollHeight: el.scrollHeight,
          clientHeight: el.clientHeight,
          scrollTop: el.scrollTop,
        }
        el.scrollTop = el.scrollHeight
        const afterTop = el.scrollTop
        const docTop = document.documentElement.scrollTop
        el.scrollTop = 0
        return { ...before, afterTop, docTop }
      })
      assert.ok(
        scrollInfo.scrollHeight > scrollInfo.clientHeight,
        'league standings should scroll internally on mobile',
      )
      assert.ok(scrollInfo.afterTop > 0, 'league standings should scroll smoothly')
      assert.equal(scrollInfo.docTop, 0, 'page must not scroll when standings scrolls')
    } else {
      assert.ok(prepBox.width >= 400, 'prep hero card should be enlarged on desktop')
    }

    const leagueQa =
      width === 1280 ? '04_league_desktop_1280' : width === 390 ? '05_league_mobile_390' : width === 375 ? '06_league_mobile_375' : ''
    await shot('league', leagueQa)
    assert.equal(await loc('.tr:not(.head)').count(), 9)
    assert.match(await loc('.prepVenue').innerText(), /天泰体育场/)
    assert.match(await loc('.prepIntel').innerText(), /同区德比 · 票房 \+15%/)

    // Dismiss onboarding banner and confirm it stays dismissed
    await click('关闭引导')
    assert.equal(await loc('.onboardBanner').count(), 0)

    // Codex anti-frustration check
    await loc('.codexBtn').click()
    await loc('.codexModal').waitFor()
    assert.equal(await loc('.codexTierStat').count(), 5, 'codex must show 5-grade progress bars')
    assert.match(await loc('.codexBanner').innerText(), /百年天泰/)
    assert.ok(
      !(await loc('.codexGrid').innerText()).includes('???'),
      'locked codex cards must show real clues instead of ???',
    )
    const codexQa = width === 1280 ? '15_codex_desktop_1280' : width === 390 ? '16_codex_mobile_390' : ''
    await shot('codex-players', codexQa)
    await click('岛城赛纪')
    await shot('codex-chronicles')
    await click('关闭')

    // Open 5-tier ladder modal and switch to 巅峰 (cross-tier) and back to 青丙
    await loc('.tierPill').click()
    await loc('.tierModal').waitFor()
    await shot('tier-modal')
    await loc('.tierItem.masterTier').click()
    assert.match(await loc('.tierPill').innerText(), /巅峰·跨级/)
    await shot('master')
    await loc('.tierPill').click()
    await loc('.tierModal').waitFor()
    await loc('.tierItem.myTier').click()
    assert.match(await loc('.tierPill').innerText(), /^青丙/)

    await click('本轮赛程')
    await shot('fixtures')
    await click('积分榜')
    await click('对手四线对比')
    await shot('compare')
    await click('关闭')

    // 3. Decluttered Lineup + Tactics Modal + Pointer Drag & Drop + Click Swap
    await click('阵容')
    await loc('.pitch').waitFor()
    assert.equal(await loc('.boardTools button').count(), 1, 'boardTools must be a single merged trigger')
    assert.equal(
      await loc('button', { hasText: '一键最优' }).count(),
      0,
      '一键最优 button must be removed from UI',
    )
    assert.match(await loc('.tacticsTrigger').innerText(), /4-3-3/)
    assert.match(await loc('.tacticsTrigger').innerText(), /传控渗透/)
    assert.match(await loc('.benchHead').innerText(), /上拉换首发/)
    const lineupQa = width === 1280 ? '09_lineup_desktop_1280' : width === 390 ? '10_lineup_mobile_390' : ''
    await shot('lineup-decluttered', lineupQa)

    // Open Tactics Modal & verify 6 horizontal mini-pitches (GK leftmost -> outfield right)
    await loc('.tacticsTrigger').click()
    await loc('.tacticsModal').waitFor()
    const miniCheck = await loc('.tacticsModal svg.miniPitch').evaluateAll((svgs) =>
      svgs.map((svg) => {
        const dots = Array.from(svg.querySelectorAll('circle.miniDot, circle.miniGk'))
        const gk = svg.querySelector('circle.miniGk')
        const xs = dots.map((c) => Number(c.getAttribute('cx')))
        return {
          count: dots.length,
          gkX: gk ? Number(gk.getAttribute('cx')) : -1,
          minX: Math.min(...xs),
          maxX: Math.max(...xs),
        }
      }),
    )
    assert.equal(miniCheck.length, 6, 'all 6 formations must render SVG miniPitch')
    for (const m of miniCheck) {
      assert.equal(m.count, 11, 'each miniPitch must render 11 players')
      assert.equal(m.gkX, m.minX, 'GK dot must be leftmost')
      assert.ok(m.gkX < 15 && m.maxX > 80, 'formation must spread horizontally left-to-right')
    }
    await shot('tactics-modal')
    await loc('.formCard', { hasText: '4-2-3-1' }).click()
    await click('完成调整')
    assert.equal(await loc('.pitchRow').count(), 5)
    assert.match(await loc('.tacticsTrigger').innerText(), /4-2-3-1/)
    await shot('lineup')

    // Helper: pointer drag from selector A to selector B
    const dragCard = async (fromSel, toSel) => {
      const a = await loc(fromSel).boundingBox()
      const b = await loc(toSel).boundingBox()
      assert.ok(a && b, 'drag endpoints must exist')
      const ax = a.x + a.width / 2
      const ay = a.y + a.height / 2
      const bx = b.x + b.width / 2
      const by = b.y + b.height / 2
      await page.mouse.move(ax, ay)
      await page.mouse.down()
      const steps = 10
      let sawGhost = false
      for (let s = 1; s <= steps; s++) {
        await page.mouse.move(ax + ((bx - ax) * s) / steps, ay + ((by - ay) * s) / steps)
        if (s === steps) {
          sawGhost = (await loc('.dragGhost').count()) > 0
        }
      }
      await page.mouse.up()
      return sawGhost
    }

    // 3a. Starter-to-Starter drag swap (0 <-> 1)
    const p0Before = await loc('[data-roster-index="0"] strong').innerText()
    const p1Before = await loc('[data-roster-index="1"] strong').innerText()
    const sawStarterGhost = await dragCard('[data-roster-index="0"]', '[data-roster-index="1"]')
    assert.ok(sawStarterGhost, 'starter drag must render floating .dragGhost')
    assert.equal(await loc('[data-roster-index="0"] strong').innerText(), p1Before)
    assert.equal(await loc('[data-roster-index="1"] strong').innerText(), p0Before)

    // 3b. Bench-to-Starter upward drag swap (11 <-> 0)
    const b11Before = await loc('[data-roster-index="11"] strong').innerText()
    const s0Before = await loc('[data-roster-index="0"] strong').innerText()
    const sawBenchGhost = await dragCard('[data-roster-index="11"]', '[data-roster-index="0"]')
    assert.ok(sawBenchGhost, 'bench upward drag must render floating .dragGhost')
    assert.equal(await loc('[data-roster-index="0"] strong').innerText(), b11Before)
    assert.equal(await loc('[data-roster-index="11"] strong').innerText(), s0Before)

    // 3c. Horizontal bench swipe must NOT trigger drag swap
    const b11Rect = await loc('[data-roster-index="11"]').boundingBox()
    await page.mouse.move(b11Rect.x + b11Rect.width / 2, b11Rect.y + b11Rect.height / 2)
    await page.mouse.down()
    await page.mouse.move(b11Rect.x + b11Rect.width / 2 - 48, b11Rect.y + b11Rect.height / 2)
    assert.equal(await loc('.dragGhost').count(), 0, 'horizontal bench swipe must not start drag')
    await page.mouse.up()
    assert.equal(await loc('[data-roster-index="11"] strong').innerText(), s0Before)

    // 3d. Click-to-swap still works (0 <-> 1)
    const c0 = await loc('[data-roster-index="0"] strong').innerText()
    const c1 = await loc('[data-roster-index="1"] strong').innerText()
    await loc('[data-roster-index="0"]').click()
    await loc('[data-roster-index="1"]').click()
    assert.equal(await loc('[data-roster-index="0"] strong').innerText(), c1)
    assert.equal(await loc('[data-roster-index="1"] strong').innerText(), c0)

    // 4. Lineup "去养成 →" & Academy (Desktop Master-Detail vs Mobile Modal + Chinese 4-axis)
    await loc('.pitch .card').first().click()
    await click('去养成 →')
    if (isMobile) {
      await loc('.playerModal').waitFor()
      assert.equal(await loc('.playerDetailPane').count(), 0)
      const modalText = await loc('.playerModal').innerText()
      for (const label of ['射门', '传球', '防守', '门将']) assert.ok(modalText.includes(label))
      await shot('player-modal', width === 390 ? '12_academy_modal_mobile_390' : '')
      await click('关闭')
    } else {
      await loc('.playerDetailPane').waitFor()
      assert.equal(await loc('.playerModal').count(), 0, 'desktop must NOT mount PlayerModal')
      const paneText = await loc('.playerDetailPane').innerText()
      for (const label of ['射门', '传球', '防守', '门将']) assert.ok(paneText.includes(label))
    }
    assert.equal(await loc('.roster button').count(), 8)
    await shot('academy', width === 1280 ? '11_academy_desktop_1280' : '')

    await loc('.filterBtn').click()
    await loc('.filterModal').waitFor()
    await shot('filter-modal')
    await loc('.filterModal button', { hasText: '前锋' }).click()
    await loc('.filterModal .primary').click()
    assert.match(await loc('.filterBtn').innerText(), /前锋/)
    await loc('.filterBtn').click()
    await loc('.filterModal button', { hasText: '重置' }).click()
    await loc('.filterModal .primary').click()
    await click('下一页')
    await shot('roster-2')

    // Switch back to 4-3-3 via merged tactics trigger
    await click('战术布阵')
    await loc('.tacticsTrigger').click()
    await loc('.formCard', { hasText: '4-3-3' }).click()
    await click('完成调整')

    // 5. Live match: calm state, >=36px speed dock, zero-spoiler suspense -> 72% reveal
    await click('赛事')
    await click('开始比赛 -10⚡')
    await loc('.pitch2d').waitFor()
    assert.equal(await loc('.controls .buttons').count(), 0, 'standalone controls button bar must be removed')
    assert.equal(await loc('.speedMenu').count(), 0, 'corner speed menu must start collapsed')
    assert.match(await loc('.speedBadge').innerText(), /^1x$/)
    assert.ok(
      (await loc('.speedBadge').boundingBox()).height >= 35.5,
      'live speedBadge hit height must be >=36px',
    )
    if (isMobile)
      assert.equal(
        Math.round((await loc('.pitch2d').boundingBox()).height),
        width === 375 ? 200 : 248,
      )
    await page.waitForFunction(
      () => {
        const field = document.querySelector('.field.calm')
        const pill = document.querySelector('.statusPill')
        return Boolean(field && pill && pill.textContent && pill.textContent.includes('比赛进行中'))
      },
      { timeout: 6000 },
    )
    assert.equal(
      await loc('.pitch2d .marker').count(),
      0,
      'calm state must render zero 2D player markers',
    )
    await shot('live-calm')
    await click('静音')
    await click('取消静音')

    // Open corner frosted speed popover, verify >=36px buttons, click-outside close, then trigger 6x
    await openSpeedMenu()
    for (const label of ['1x', '3x', '6x', '暂停', '跳过本场']) {
      assert.equal(await speedMenuBtn(label).count(), 1, `speed menu must contain ${label}`)
      assert.ok(
        (await speedMenuBtn(label).boundingBox()).height >= 35.5,
        `speed menu button ${label} must be >=36px`,
      )
    }
    await shot('live-speed-menu')
    const pitchBox = await loc('.pitch2d').boundingBox()
    await page.mouse.click(pitchBox.x + pitchBox.width - 14, pitchBox.y + 14)
    assert.equal(await loc('.speedMenu').count(), 0, 'clicking outside pitch must close speed menu')

    await openSpeedMenu()
    await speedMenuBtn('6x').evaluate((el) => {
      el.addEventListener(
        'click',
        () => {
          const began = window.performance.now()
          const observer = new window.MutationObserver(() => {
            if (document.querySelector('.rewards')) {
              window.probe.elapsed = window.performance.now() - began
              observer.disconnect()
            }
          })
          observer.observe(document.body, { childList: true, subtree: true })
        },
        { capture: true, once: true },
      )
    })
    await speedMenuBtn('6x').click()
    assert.equal(await loc('.speedMenu').count(), 0, 'selecting 6x must auto-close speed menu')
    assert.match(await loc('.speedBadge').innerText(), /^6x$/)
    await loc('.field.replaying .shot').waitFor()
    assert.equal(await loc('.pitch2d .marker').count(), 8)
    await shot('live-highlight')
    await loc('.rewards').waitFor({ timeout: 10000 })
    const elapsed = await page.evaluate(() => window.probe.elapsed)
    elapsedByViewport[`${width}x${height}`] = Math.round(elapsed)
    console.log('6x', width, elapsed)
    assert.ok(elapsed < 10000)
    assert.match(await loc('.ratingBlock h4').innerText(), /本场队内评分（前三）/)
    assert.equal(await loc('.summaryNote').count(), 1, 'summary must display post-match review note')
    const sumQa = width === 1280 ? '19_summary_desktop_1280' : width === 390 ? '20_summary_mobile_390' : ''
    await shot('result', sumQa)
    await click('返回联赛')
    assert.match(await button('恢复精力').innerText(), /90\/100/)
    await click('恢复精力')
    await click('恢复 50 精力 · 20 钻')
    assert.match(await button('恢复精力').innerText(), /140\/100/)

    // Replay from 近期战报 & verify zero-spoiler suspense -> 72% reveal + manual replay + pause freeze
    await click('近期战报')
    await shot('reports')
    await loc('.reports>button').first().click()
    // Stay at 1x so the 2.3s suspense window (<72%) is reliably paused before reveal
    await loc('.field.replaying.suspense').waitFor({ timeout: 9000 })
    await pickSpeedAction('暂停')
    // Verify zero-spoiler suspense state
    assert.equal(await loc('.field.replaying.suspense').count(), 1, 'must still be in suspense when paused')
    assert.equal(await loc('.suspensePill').count(), 1, 'suspense pill must show before 72% reveal')
    const suspenseText = await loc('.feed .suspenseItem').first().innerText()
    assert.doesNotMatch(
      suspenseText,
      /进球|破门|得分|扑出|扑救|中柱|立柱|门柱|横梁|偏出|滑门/,
      'suspense commentary must not spoil outcome',
    )
    const susQa = width === 1280 ? '17a_live_suspense_desktop_1280' : width === 390 ? '18a_live_suspense_mobile_390' : ''
    await shot('live-suspense', susQa)
    // Resume at 3x and wait for 72% reveal
    await pickSpeedAction('3x')
    await loc('.field.replaying.revealed').waitFor({ timeout: 6000 })
    await pickSpeedAction('暂停')
    const revQa = width === 1280 ? '17b_live_revealed_desktop_1280' : width === 390 ? '18b_live_revealed_mobile_390' : ''
    await shot('live-revealed', revQa)

    // Resume at 6x until >=3 revealed chips, test manual replay + freeze
    await pickSpeedAction('6x')
    await page.waitForFunction(() => document.querySelectorAll('.chips button').length >= 3, {
      timeout: 8000,
    })
    const chipCount = await loc('.chips button').count()
    assert.ok(chipCount >= 3, 'curated match highlights should render multiple replay chips')
    await loc('.chips button').first().click()
    await pickSpeedAction('暂停')
    assert.equal(await loc('.speedMenu').count(), 0, 'selecting pause must auto-close speed menu')
    assert.match(await loc('.speedBadge').innerText(), /^已暂停$/)
    await page.waitForTimeout(80)
    assert.equal(await loc('.pitch2d .marker').count(), 8)
    const frozen = await loc('.pitch2d').innerHTML()
    await page.waitForTimeout(150)
    assert.equal(await loc('.pitch2d').innerHTML(), frozen)
    await pickSpeedAction('继续')
    assert.match(await loc('.speedBadge').innerText(), /^6x$/)
    await pickSpeedAction('跳过本场')
    await click('返回联赛')

    // 6. Arena (Desktop 2-col vs Mobile 1-col)
    await click('排名赛')
    assert.match(await loc('.arenaRange').innerText(), /可挑战前 10 名 · #90 ~ #99/)
    if (!isMobile) {
      const leftBox = await loc('.arenaLeft').boundingBox()
      const rightBox = await loc('.rivals').boundingBox()
      assert.ok(
        leftBox.x + leftBox.width <= rightBox.x + 2,
        'desktop arena must be a 2-column layout',
      )
    }
    const readRivalRanks = () =>
      loc('.rivals article').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-rank'))))
    const beforeRivals = await readRivalRanks()
    assert.equal(beforeRivals.length, 4)
    assert.ok(beforeRivals.every((r) => r >= 90 && r <= 99))
    const arenaQa = width === 1280 ? '07_arena_desktop_1280' : width === 390 ? '08_arena_mobile_390' : ''
    await shot('arena', arenaQa)
    await click('刷新对手（免费）')
    const afterRivals = await readRivalRanks()
    assert.equal(afterRivals.length, 4)
    assert.ok(afterRivals.every((r) => r >= 90 && r <= 99))
    assert.notEqual(afterRivals.join(','), beforeRivals.join(','))
    await click('完整排名榜')
    await loc('.ladderModal').waitFor()
    assert.equal(await loc('.ladderRow:not(.head)').count(), 10)
    assert.match(await loc('.ladderRow[data-rank="1"]').innerText(), /青岛02黄金一代/)
    await click('下一页')
    assert.equal(await loc('.ladderRow[data-rank="11"]').count(), 1)
    await click('我的位置')
    assert.match(await loc('.ladderRow.mine[data-rank="100"]').innerText(), /市南新军FC/)
    assert.match(await loc('.ladderRow.mine[data-rank="100"]').innerText(), /第100位入榜 · 最新加入/)
    await click('Top 10')
    assert.equal(await loc('.ladderRow[data-rank="1"]').count(), 1)
    await click('尾席')
    assert.equal(await loc('.ladderRow[data-rank="100"]').count(), 1)
    await click('关闭')
    await click('奖励规则')
    const rulesText = await loc('.modal').innerText()
    assert.match(rulesText, /408 钻/)
    assert.match(rulesText, /同一对手挑战后需冷却 30 分钟/)
    await shot('rules')
    await click('关闭')

    let tries = 0
    while ((await loc('.rivals article[data-rank="99"]').count()) === 0 && tries++ < 10) {
      await click('刷新对手（免费）')
    }
    assert.equal(await loc('.rivals article[data-rank="99"]').count(), 1)
    const rival99Name = await loc('.rivals article[data-rank="99"] strong').innerText()
    let wonRank = 100,
      swappedId = 99
    const triedIds = new Set()
    for (let attempt = 0; attempt < 5 && wonRank === 100; attempt++) {
      let card = loc('.rivals article[data-rank="99"]')
      if (triedIds.has(99) || (await card.count()) === 0) {
        card = loc('.rivals article:has(button:enabled)').first()
      }
      const targetRank = Number(await card.getAttribute('data-rank'))
      const targetId = Number(await card.getAttribute('data-entry-id'))
      const targetName = await card.locator('strong').innerText()
      triedIds.add(targetId)
      await card.locator('button').click()
      if (attempt === 0) await shot('arena-live')
      await pickSpeedAction('跳过本场')
      await loc('.modal').waitFor()
      const txt = await loc('.modal').innerText()
      if (new RegExp('挑战成功 · #' + targetRank).test(txt)) {
        wonRank = targetRank
        swappedId = targetId
        assert.match(txt, new RegExp('与 ' + targetName + ' 互换排名：#100 → #' + targetRank))
        await shot('arena-reward')
      }
      await click('返回排名赛')
    }
    assert.ok(wonRank < 100)
    await click('完整排名榜')
    await loc('.ladderModal').waitFor()
    await click('我的位置')
    assert.match(await loc(`.ladderRow.mine[data-rank="${wonRank}"]`).innerText(), /市南新军FC/)
    assert.match(await loc(`.ladderRow[data-entry-id="${swappedId}"]`).innerText(), /冷却中/)
    if (wonRank === 99)
      assert.match(
        await loc('.ladderRow:not(.mine)[data-rank="100"]').innerText(),
        new RegExp(rival99Name),
      )
    await shot('arena-ladder')
    await click('关闭')

    // 7. Scout, Market (no clubTag line-wrap + deficit label), Academy upgrade
    await click('球探引援')
    if (isMobile) {
      const infoHeights = await loc('.scout h2 button').evaluateAll((els) =>
        els.map((e) => e.getBoundingClientRect().height),
      )
      assert.ok(infoHeights.every((bh) => bh >= 35.5), 'scout info buttons must be >=36px on mobile')
    }
    await shot('scout')
    await loc('.elite .primary').click()
    await shot('scout-active')
    await loc('.elite .speed').click()
    await loc('.elite .primary').click()
    await loc('.prize.SR').waitFor()
    await shot('captain')
    await click('继续招募')
    await loc('.community .primary').click()
    await page.waitForTimeout(1200)
    await shot('countdown')
    await loc('.community .speed').click()
    await loc('.community .primary').click()
    await click('继续招募')
    await click('转会')
    // Verify market club badges never wrap mid-word
    const badgeHeights = await loc('.market .clubBadge').evaluateAll((els) =>
      els.map((e) => ({ text: e.textContent, h: e.getBoundingClientRect().height })),
    )
    assert.ok(
      badgeHeights.every((b) => b.h <= 24),
      'market club badges must stay single-line without mid-word wrapping: ' +
        JSON.stringify(badgeHeights),
    )
    const marketQa = width === 1280 ? '13_market_desktop_1280' : width === 390 ? '14_market_mobile_390' : ''
    await shot('market', marketQa)
    await loc('.market button:enabled').first().click()
    assert.equal(await loc('.market article').count(), 5)
    await click('阵容')
    await click('球员养成')
    if (isMobile) {
      await loc('.roster button').first().click()
      await loc('.playerModal').waitFor()
      await loc('.playerModal .primary').click()
      assert.equal(await loc('.playerModal').count(), 1, 'player modal must stay open after upgrade')
      await shot('level')
      await click('关闭')
    } else {
      await loc('.roster button').first().click()
      await loc('.playerDetailPane .primary').click()
      assert.equal(await loc('.playerModal').count(), 0)
      await shot('level')
    }

    // 8. Settings (2 audio switches + tone segmented control), export/import V4, V2 migration, 5-back, legend, reduced-motion
    await click('存档设置')
    assert.equal(await loc('[role=switch]').count(), 2, 'settings must keep strictly 2 audio switches')
    assert.equal(
      await loc('.toneSegment button[aria-pressed="true"]').innerText(),
      '青岛看球风',
    )
    const settingsQa = width === 1280 ? '21_settings_desktop_1280' : width === 390 ? '22_settings_mobile_390' : ''
    await shot('settings', settingsQa)
    await loc('.toneSegment button', { hasText: '标准书面语' }).click()
    assert.equal(
      await loc('.toneSegment button[aria-pressed="true"]').innerText(),
      '标准书面语',
    )

    await page.getByRole('switch').first().click()
    await page.getByRole('switch').last().click()
    const saved = await exportSave()
    assert.equal(saved.version, 4)
    assert.equal(saved.club.colors[0].toLowerCase(), '#e65100')
    assert.ok(Array.isArray(saved.unlockedRealIds))
    assert.equal(saved.stamina, 140)
    assert.equal(saved.arena.rank, wonRank)
    assert.equal(saved.arena.ladder.length, 100)
    assert.equal(saved.arena.ladder[wonRank - 1], 0)
    assert.equal(saved.arena.ladder[99], swappedId)
    assert.ok(saved.arena.cooldowns[String(swappedId)] > saved.clockFloorMs)
    assert.equal(saved.reports.length, 1)
    assert.ok(saved.reports[0].events.some((e) => Boolean(e.highlight)))
    assert.equal(saved.roster.length, 19)
    const probe = await page.evaluate(() => window.probe)
    assert.ok(probe.notes > 20 && probe.tracks.join('').includes('010'))
    for (const name of ['flare', 'pulse', 'pop']) assert.ok(probe.animations.includes(name))

    await page.reload()
    await loc('.table').waitFor()
    assert.ok(await loc('nav button.current').innerText().then((t) => t.includes('赛事')))
    assert.ok(await loc('.tabs button.active').innerText().then((t) => t.includes('联赛')))
    await click('存档设置')
    assert.equal(await loc('[role=switch][aria-checked=false]').count(), 2)
    assert.equal(
      await loc('.toneSegment button[aria-pressed="true"]').innerText(),
      '标准书面语',
      'tone preference must persist across reload',
    )
    await click('重置游戏')
    await click('确认删除全部进度')
    await click('从备份恢复')
    await restore(saved)
    await loc('.table').waitFor()
    await click('存档设置')
    assert.deepEqual(
      { ...(await exportSave()), clockFloorMs: 0 },
      { ...saved, clockFloorMs: 0 },
    )

    // Arena cooldown persistence check
    const champSave = {
      ...saved,
      arena: {
        ...saved.arena,
        rank: 1,
        bestRank: 1,
        triesLeft: 5,
        buysToday: 0,
        ladder: [0, ...Array.from({ length: 99 }, (_, i) => i + 1)],
        cooldowns: {},
      },
    }
    await restore(champSave)
    await click('排名赛')
    const targetCard = loc('.rivals article[data-rank="2"]')
    await targetCard.locator('button').click()
    await pickSpeedAction('跳过本场')
    await loc('.modal').waitFor()
    await click('返回排名赛')
    const coolBtn = loc('.rivals article[data-rank="2"] button')
    assert.ok(await coolBtn.isDisabled(), 'cooled rival button must be disabled')
    const firstLabel = await coolBtn.innerText()
    assert.match(firstLabel, /^冷却 (29|30):\d{2}$/)
    await shot('arena-cooldown')
    await page.waitForTimeout(1200)
    const secondLabel = await coolBtn.innerText()
    assert.match(secondLabel, /^冷却 (29|30):\d{2}$/)
    assert.notEqual(secondLabel, firstLabel, 'cooldown countdown must tick live')
    await click('完整排名榜')
    await loc('.ladderModal').waitFor()
    assert.match(await loc('.ladderRow[data-rank="2"]').innerText(), /冷却中/)
    await shot('arena-cooldown-ladder')
    await click('关闭')
    await page.reload()
    await loc('.table').waitFor()
    await click('排名赛')
    const afterReloadBtn = loc('.rivals article[data-rank="2"] button')
    assert.ok(await afterReloadBtn.isDisabled(), 'cooldown must persist after reload')
    assert.match(await afterReloadBtn.innerText(), /^冷却 (29|30):\d{2}$/)

    // V2 import migration check
    await click('存档设置')
    const old = {
      ...saved,
      version: 2,
      divisions: saved.divisions.slice(0, 3),
      milestones: saved.milestones.slice(0, 3),
      results: saved.results.filter((r) => r.league < 3),
    }
    for (const k of [
      'arena',
      'scout',
      'lastNoonKey',
      'clockFloorMs',
      'dailyNotice',
      'gems',
      'stamina',
      'staminaBuysToday',
      'unlockedRealIds',
    ])
      delete old[k]
    for (const event of old.reports[0].events) {
      delete event.goal
      delete event.highlight
    }
    delete old.award.gems
    delete old.award.flavorLabel
    delete old.award.flavorBonus
    await restore(old)
    await shot('v2-import')
    await click('存档设置')
    const migrated = await exportSave()
    assert.equal(migrated.version, 4)
    assert.equal(migrated.gems, 120)
    assert.equal(migrated.results.length, 20)
    assert.deepEqual(migrated.reports, old.reports)

    // Extreme long-name 5-back formation stress test
    const longNames = ['斯特兰德贝里', '安杰尔科维奇', '阿布都合力力', '内尔松·卢斯', '梅米舍维奇']
    const longSave = {
      ...migrated,
      formation: '5-3-2',
      roster: migrated.roster.map((p, i) =>
        i >= 5 && i < 10
          ? { ...p, name: longNames[i - 5], role: 'DEF', grade: 'UR', shirtNo: 10 + i, clubTag: '青岛海牛' }
          : p,
      ),
    }
    await restore(longSave)
    await click('阵容')
    await loc('.pitch').waitFor()
    const pitchText = await loc('.pitch').innerText()
    assert.match(pitchText, /斯特兰德/)
    assert.match(pitchText, /安杰尔科/)
    assert.match(pitchText, /阿布都合/)
    assert.match(pitchText, /卢斯/)
    await shot('longname-5back')
    await click('存档设置')
    await restore(migrated)

    // Legend reveal, star-up in Academy, reduced-motion
    await click('存档设置')
    await page.getByRole('switch').first().click()
    await page.getByRole('switch').last().click()
    const legends = { ...migrated, badges: 10, milestones: [true, false, false, false, false] }
    legends.scout.tasks.legend = {
      durationMs: 300000,
      completesAtMs: migrated.clockFloorMs,
      debut: false,
      players: ['SR', 'SSR', 'UR', 'SR', 'SSR'].map((grade, i) => ({ ...saved.roster[i], grade })),
    }
    await restore(legends)
    await click('球探引援')
    await loc('.legend .primary').click()
    await shot('legend')
    await click('继续招募')
    await click('阵容')
    await click('球员养成')
    if (isMobile) {
      await loc('.roster button').first().click()
      await loc('.playerModal').waitFor()
      await loc('.playerModal .secondary').click()
      assert.equal(await loc('.playerModal').count(), 1, 'player modal must stay open after star-up')
      await shot('star')
      await click('关闭')
    } else {
      await loc('.roster button').first().click()
      await loc('.playerDetailPane .secondary').click()
      await shot('star')
    }
    const animations = await page.evaluate(() => window.probe.animations)
    for (const name of ['sweep', 'halo', 'pulse']) assert.ok(animations.includes(name))
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await click('球探引援')
    await shot('reduced-motion')
    assert.equal(
      await loc('.resources button')
        .first()
        .evaluate((el) => window.getComputedStyle(el).animationName),
      'none',
    )
    assert.deepEqual(errors, [])
    await writeFile(
      folder + '/evidence.json',
      JSON.stringify({ width, height, elapsed, probe, animations, errors, evidence }, null, 2),
    )
    await page.close()
  }
  console.log('ALL 4 VIEWPORTS PASSED! 6x elapsed (ms):', elapsedByViewport)
} finally {
  await browser?.close()
  await new Promise((resolve) => server.httpServer.close(resolve))
}
