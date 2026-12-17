import type { Grade, Role, Formation, Style, Pool } from '../types'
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
export const leagueNames = ['青岛丙级', '青岛乙级', '青岛甲级', '青岛超级联赛', '青岛大师联赛'] as const
export const leagueShorts = ['丙级', '乙级', '甲级', '超级', '大师'] as const
export const leagueMult = [1, 2, 3, 4.5, 6.5] as const
export const upperDivisions = () => [[25,26,27,28,29,30,31,32],[33,34,35,36,37,38,39,40]]
export const clubs: [number, string, number][] = [
  [1, '市北海泊河', 382],
  [8, '平度云山', 405],
  [2, '李沧蓝鲸', 426],
  [9, '莱西湖光', 450],
  [7, '胶州湾联', 473],
  [6, '即墨古城', 502],
  [4, '西海岸灯塔', 536],
  [5, '城阳白沙河', 560],
  [3, '崂山流清湾', 605],
  [0, '市南老城', 630],
  [1, '市北红瓦', 668],
  [2, '李沧绿城', 701],
  [9, '莱西飞鹰', 735],
  [8, '平度天柱', 764],
  [7, '胶州金岸', 805],
  [6, '即墨温泉', 835],
  [1, '市北港务', 870],
  [2, '李沧世园', 910],
  [7, '胶州少海', 948],
  [4, '西海岸大学城港湾', 980],
  [0, '市南天泰海湾', 1020],
  [3, '崂山国信海天', 1080],
  [5, '城阳青春飓风', 1150],
  [0, '市南栈桥', 488],
[0,'市南浮山湾',1190],[1,'市北台东潮',1230],[2,'李沧虎山魂',1275],[6,'即墨鳌山湾',1320],[7,'胶州上合港',1365],[8,'平度大泽山',1410],[9,'莱西姜山湿地',1455],[4,'西海岸金沙滩',1500],
[2,'李沧沧口湾',1550],[6,'即墨蓝谷领航',1600],[7,'胶州空港雄鹰',1650],[1,'市北邮轮母港',1705],[5,'城阳靖城荣耀',1760],[4,'西海岸灵山湾',1815],[3,'崂山巨峰之巅',1865],[0,'市南奥帆传奇',1920],
]
export const roles: Role[] = ['ATK', 'MID', 'DEF', 'GK']
export const positions: Record<Role, string> = { ATK: '前锋', MID: '中场', DEF: '后卫', GK: '门将' }
export const attributes = ['SHO', 'PAS', 'TAC', 'GKP']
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
export const topBonuses = [[],[],[],[60000,40000,25000,15000],[180000,120000,75000,45000,30000,15000]]
export const topGems = [[],[],[],[40,25,15,10],[100,60,40,25,15,10]]
export const milestonePrizes = [6000,18000,36000,75000,150000]
export const milestoneGems = [50,80,120,180,300]
export const prices = [120, 460, 1500, 4500, 12500]
export const badges = [1, 2, 6, 18, 50]
export const pools: Record<Pool, { name: string; cost: number; odds: number[]; rule: string }> = {
  community: {
    name: '社区球探',
    cost: 600,
    odds: [72, 25, 3, 0, 0],
    rule: '每轮赠送 1 次 · 无保底',
  },
  elite: {
    name: '十区市精英',
    cost: 2400,
    odds: [0, 70, 26, 4, 0],
    rule: '10 抽必出 SR+ · 30 抽必出 SSR',
  },
  legend: {
    name: '岛城传奇',
    cost: 8000,
    odds: [0, 0, 70, 27, 3],
    rule: '20 抽起 UR 概率递增 · 35 抽必出 UR',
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
]
export const saves = [
  '判断准确，稳稳抱住{name}的低射。',
  '封住近角，挡下{name}势大力沉的抽射！',
  '反应神速，将{name}的头球扑出。',
  '鱼跃侧扑，指尖化解{name}的弧线球。',
]
export const finishes = [
  '一脚劲射直挂死角',
  '倒地铲射破网',
  '迎球抽射，击中横梁下沿弹进球门',
  '反越位成功，冷静推射远角',
]
export const playByPlay = [
  '贴着边线加速，低平球扫向门前！',
  '跟进抢到第二点，一脚凌空抽射稍稍偏出。',
  '在弧顶连续变向，起脚打在防守队员身上。',
  '从两人之间送出直塞，队友抢射擦柱而出。',
  '抢在后卫之前甩头攻门，球飞过横梁。',
  '接到一脚斜长传，小角度挑射击中边网。',
]

export const goalTemplates=['wing_cross','through_one_on_one','arc_long_shot','corner_header','counter_one_two','cut_inside_curler'] as const
