import type { MatchFlavor, Style } from '../types'

export type CopyTone = 'qingdao' | 'standard'

function shortDistrict(district: string): string {
  return district.replace('新区', '')
}

export function onboardCopy(tone: CopyTone, district: string): { badge: string; text: string } {
  const short = shortDistrict(district)
  if (tone === 'qingdao') {
    return {
      badge: '老队长提示',
      text: `老队长叮嘱：先去青超球探把咱${short}队长签下来，别吃首轮闷亏`,
    }
  }
  return {
    badge: '首战引导',
    text: `新军起航：先去球探签约${short}专属 SR 队长，补齐火力再踢首战`,
  }
}

export function prepNoteCopy(
  tone: CopyTone,
  params: {
    stadium: string
    weather: string
    flavor: MatchFlavor | null
    counter: number
    opponentStyle: Style
    isHome: boolean
  },
): { title: string; text: string } {
  const { stadium, weather, flavor, counter: rel, opponentStyle, isHome } = params
  const bonusPct = flavor ? Math.round(flavor.bonusRate * 100) : 0

  if (tone === 'qingdao') {
    const opener = `${stadium}${weather}，脚下多倒两脚别盲目大脚。`
    if (flavor) {
      if (flavor.kind === 'beerfest') {
        return {
          title: '更衣室便签',
          text: `${opener}啤酒节狂欢夜赛上座拉满，门票收入 +${bonusPct}%（票房 +${bonusPct}%），赢球赛后哈两杯！`,
        }
      }
      if (flavor.kind === 'derby') {
        return {
          title: '更衣室便签',
          text: `${opener}${flavor.label}老伙计碰面，球市火热票房 +${bonusPct}%，咬紧牙关拼到底！`,
        }
      }
      return {
        title: '更衣室便签',
        text: `${opener}${flavor.label}全城盯紧，焦点票房 +${bonusPct}%，打出咱岛城新军的精气神！`,
      }
    }
    const tacticHint =
      rel > 1
        ? `咱的打法正克对手「${opponentStyle}」，放开手脚压上去打。`
        : rel < 1
          ? `对手「${opponentStyle}」有点克咱，开赛前可以去战术板微调一下。`
          : isHome
            ? '主场看台撑腰，稳住中场节奏慢慢磨。'
            : '客场作战先扎紧篱笆，打好防反效率。'
    return { title: '更衣室便签', text: opener + tacticHint }
  }

  const venueLine = `${stadium}${weather}，${isHome ? '坐拥主场 +3% 加成' : '客场作战宜稳固阵型'}。`
  if (flavor) {
    if (flavor.kind === 'beerfest') {
      return {
        title: '赛前简报',
        text: `${venueLine}本轮恰逢${flavor.label}，门票收入额外 +${bonusPct}%（票房 +${bonusPct}%），建议全员出战。`,
      }
    }
    return {
      title: '赛前简报',
      text: `${venueLine}本场为${flavor.label}，关注度显著提升，门票收入额外 +${bonusPct}%（票房 +${bonusPct}%）。`,
    }
  }
  const tacticLine =
    rel > 1
      ? `当前战术克制对手「${opponentStyle}」(+12%)，占据进攻先手。`
      : rel < 1
        ? `对手「${opponentStyle}」形成战术克制 (−6%)，赛前可于战术板调整。`
        : `双方同为「${opponentStyle}」，中场争夺与临门一脚将决定胜负。`
  return { title: '赛前简报', text: venueLine + tacticLine }
}

export function summaryNoteCopy(
  tone: CopyTone,
  params: {
    result: 'win' | 'draw' | 'loss'
    district: string
    opponentName: string
    hasCaptain: boolean
  },
): { title: string; text: string } {
  const short = shortDistrict(params.district)
  if (tone === 'qingdao') {
    if (params.result === 'win') {
      return {
        title: '更衣室复盘',
        text: `拿下${params.opponentName}真解气！看台一片欢呼，趁热把首发升升级，下轮接着干。`,
      }
    }
    if (params.result === 'draw') {
      return {
        title: '更衣室复盘',
        text: `和${params.opponentName}掰成平手，细节就差临门那一脚，调调阵型下场拿三分。`,
      }
    }
    return {
      title: '更衣室复盘',
      text: params.hasCaptain
        ? `这局面对${params.opponentName}踢得有点紧巴，复盘一下克制关系，换套打法下轮扳回来！`
        : `这局踢得有点紧巴，赶紧去球探把咱${short}专属队长领回来，下轮把场子找回来！`,
    }
  }

  if (params.result === 'win') {
    return {
      title: '复盘建议',
      text: `本场击败${params.opponentName}全取三分，建议将赛后奖金优先投入核心位置升级以巩固优势。`,
    }
  }
  if (params.result === 'draw') {
    return {
      title: '复盘建议',
      text: `与${params.opponentName}战成平局各取一分，赛前可在战术板针对下轮对手打法选择克制策略。`,
    }
  }
  return {
    title: '复盘建议',
    text: params.hasCaptain
      ? `本场不敌${params.opponentName}，建议在阵容页调整克制战术并在球员养成中提升薄弱位置战力。`
      : `本场惜败${params.opponentName}，建议先前往球探签约${short}专属 SR 队长补强火力后再战下轮。`,
  }
}
