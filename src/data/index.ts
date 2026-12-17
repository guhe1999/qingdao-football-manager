import type { Grade, Role, Formation, Style, Pool } from '../types'
import {
  realClubs,
  arenaClubs,
  districtCards,
  districtMeta,
  districtDefaultColors,
  chronicleCards,
  realClubByName,
} from './realClubs'
import { realPlayers, realPlayerById, realPlayerByName, realPlayersByGrade } from './realPlayers'
import {
  qdStarts,
  qdNeutralStarts,
  qdPlayByPlay,
  qdFinishes,
  qdSaves,
  qdSkillCalls,
  qdWeathers,
} from './commentaryQd'

export {
  realClubs,
  realClubByName,
  arenaClubs,
  districtCards,
  districtMeta,
  districtDefaultColors,
  chronicleCards,
  realPlayers,
  realPlayerById,
  realPlayerByName,
  realPlayersByGrade,
  qdStarts,
  qdNeutralStarts,
  qdPlayByPlay,
  qdFinishes,
  qdSaves,
  qdSkillCalls,
  qdWeathers,
}

export const DISCLAIMER =
  '非商业球迷致敬独立作品 · 队名与球员名仅作青岛足球文化科普与单机模拟，与现实俱乐部及个人无商业关联'

export const districts = [
  '市南',
  '市北',
  '李沧',
  '崂山',
  '西海岸新区',
  '城阳',
  '即墨',
  '胶州',
  '平度',
  '莱西',
]
export const venues = [
  '天泰体育场',
  '弘诚体育场',
  '李沧虎山球场',
  '国信体育场',
  '西海岸大学城体育场',
  '青春足球场',
  '即墨创智体育场',
  '胶州体育中心',
  '平度奥体中心',
  '莱西体育中心',
]
export const legacyVenues = [
  '天泰体育场',
  '海泊河体育场',
  '李沧体育场',
  '国信体育场',
  '大学城体育场',
  '青春足球场',
  '即墨体育中心',
  '胶州体育中心',
  '平度奥体中心',
  '莱西体育中心',
]
export const leagueNames = [
  '青岛城市丙级联赛',
  '青岛城市乙级联赛',
  '青岛城市甲级联赛',
  '青岛城市超级联赛',
  '岛城职业巅峰联赛',
] as const
export const leagueShorts = ['青丙', '青乙', '青甲', '青超', '巅峰'] as const
export const leagueMult = [1, 2, 3, 4.5, 6.5] as const
export const upperDivisions = () => [
  [25, 26, 27, 28, 29, 30, 31, 32],
  [33, 34, 35, 36, 37, 38, 39, 40],
]
export const clubs: [number, string, number][] = realClubs.map((c) => [c.district, c.name, c.ovr])

export const roles: Role[] = ['ATK', 'MID', 'DEF', 'GK']
export const positions: Record<Role, string> = { ATK: '前锋', MID: '中场', DEF: '后卫', GK: '门将' }
export const attributes = ['射门', '传球', '防守', '门将']
export const formations: Formation[] = ['4-4-2', '4-3-3', '4-2-3-1', '3-5-2', '5-3-2', '4-5-1']
export const styles: Style[] = ['传控渗透', '防守反击', '边路快攻']
export const grades: Grade[] = ['N', 'R', 'SR', 'SSR', 'UR']
export const colors: Record<Grade, string> = {
  N: '#22c55e',
  R: '#3b82f6',
  SR: '#a855f7',
  SSR: '#f97316',
  UR: '#ef4444',
}
export const palette = [
  '#1962b9',
  '#efb345',
  '#db3c50',
  '#12b981',
  '#c6ebff',
  '#8b5aca',
  '#14243a',
  '#ffffff',
]
export const captains = [
  '林海峰',
  '周海涛',
  '许天佑',
  '秦云飞',
  '唐远航',
  '陆晨曦',
  '江浩然',
  '赵星河',
  '孙大川',
  '王振宇',
]
export const skills = [
  '海风弯刀',
  '港湾长传',
  '沧口飞翼',
  '崂顶摘星',
  '金沙旋风',
  '青春闪击',
  '古城重炮',
  '少海穿针',
  '云山突进',
  '湖心落叶',
]
export const starters = [
  '徐峰',
  '林浩',
  '郑阳',
  '张宇',
  '陈涛',
  '周凯',
  '李明',
  '王磊',
  '赵航',
  '孙翔',
  '吴越',
  '杨帆',
  '于洋',
  '高山',
  '黄健',
  '马超',
]
export const surnames = '刘宋谢方尹陆白丁苏姜范梁周王夏魏孙李吴江郑张沈冯徐田韩杜秦许'
export const given =
  '海涛,远航,飞,鹏,嘉树,凯,志鹏,东,星宇,旭,成,泽,鹏飞,云,晨,浩,一鸣,锋,景明,松'.split(',')
export const matchPrizes = [400, 750, 1200]
export const topBonuses = [
  [],
  [],
  [],
  [60000, 40000, 25000, 15000],
  [180000, 120000, 75000, 45000, 30000, 15000],
]
export const topGems = [[], [], [], [40, 25, 15, 10], [100, 60, 40, 25, 15, 10]]
export const milestonePrizes = [6000, 18000, 36000, 75000, 150000]
export const milestoneGems = [50, 80, 120, 180, 300]
export const prices = [120, 460, 1500, 4500, 12500]
export const badges = [1, 2, 6, 18, 50]
export const pools: Record<Pool, { name: string; cost: number; odds: number[]; rule: string }> = {
  community: {
    name: '市长杯·社区青训',
    cost: 600,
    odds: [72, 25, 3, 0, 0],
    rule: '每轮赠送 1 次 · 含草根与市长杯新苗',
  },
  elite: {
    name: '青超·十区争霸',
    cost: 2400,
    odds: [0, 70, 26, 4, 0],
    rule: '10 抽必出 SR+ · 30 抽必出 SSR（100% 具名）',
  },
  legend: {
    name: '职业殿堂·岛城名宿',
    cost: 8000,
    odds: [0, 0, 70, 27, 3],
    rule: '20 抽起 UR 递增 · 35 抽必出 UR（100% 具名）',
  },
}
export const landmarks = [
  '栈桥',
  '五四广场',
  '奥帆中心',
  '小鱼山',
  '八大关',
  '浮山湾',
  '石老人',
  '金沙滩',
  '青春足球场',
  '白沙湾基地',
]
export const saves = qdSaves
export const finishes = qdFinishes
export const playByPlay = qdPlayByPlay

export const goalTemplates = [
  'wing_cross',
  'through_one_on_one',
  'arc_long_shot',
  'corner_header',
  'counter_one_two',
  'cut_inside_curler',
] as const
