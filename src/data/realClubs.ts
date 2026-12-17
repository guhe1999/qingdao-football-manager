import type { ChronicleCard, DistrictMeta, RealClubDef } from '../types'

// 40 支联赛 NPC 俱乐部（槽位 id = 1..40 严格对应 L0:[1..7,24] / L1:[8..15] / L2:[16..23] / L3:[25..32] / L4:[33..40]）
// signatureLineup 按 4-3-3 位置顺序排布：[ATK×3, MID×3, DEF×4, GK×1]
export const realClubs: readonly RealClubDef[] = [
  // === L0 青岛城市丙级联赛（青丙草根，id=1..7 + id=24）===
  { id: 1, district: 1, name: '市北海泊河', ovr: 382, stadium: '弘诚体育场' },
  { id: 2, district: 0, name: '市南八大关', ovr: 405, stadium: '天泰外场' },
  { id: 3, district: 2, name: '李沧沧口老街', ovr: 426, stadium: '李沧虎山球场' },
  { id: 4, district: 3, name: '崂山沙子口', ovr: 450, stadium: '国信外场' },
  { id: 5, district: 5, name: '城阳白沙湾草根', ovr: 473, stadium: '白沙湾足球基地' },
  { id: 6, district: 6, name: '即墨古城联', ovr: 502, stadium: '即墨创智体育场' },
  { id: 7, district: 4, name: '西海岸金沙滩', ovr: 536, stadium: '灵山湾球场' },

  // === L1 青岛城市乙级联赛（青乙新锐，id=8..15）===
  { id: 8, district: 5, name: '城阳一中青训', ovr: 560, stadium: '白沙湾足球基地' },
  { id: 9, district: 3, name: '青岛二中海风', ovr: 605, stadium: '松岭路球场' },
  { id: 10, district: 1, name: '市北实验青训', ovr: 630, stadium: '弘诚体育场' },
  { id: 11, district: 7, name: '胶州少海新锐', ovr: 668, stadium: '胶州体育中心' },
  { id: 12, district: 4, name: '西海岸灵山卫', ovr: 701, stadium: '大学城外场' },
  { id: 13, district: 6, name: '即墨温泉联', ovr: 735, stadium: '即墨创智体育场' },
  { id: 14, district: 8, name: '平度同和青训', ovr: 764, stadium: '平度奥体中心' },
  { id: 15, district: 9, name: '莱西沽河新锐', ovr: 805, stadium: '莱西体育中心' },

  // === L2 青岛城市甲级联赛（青甲劲旅，id=16..23）===
  { id: 16, district: 6, name: '即墨蓝谷航海', ovr: 835, stadium: '即墨创智体育场' },
  { id: 17, district: 1, name: '青岛樱花', ovr: 870, stadium: '弘诚体育场', colors: ['#ec4899', '#ffffff'],
    signatureLineup: ['r_dengjiajie', 'n_taidong_atk', 'r_lvkairui', 'n_hongcheng_mid', 'r_wenzhengkuan', 'r_xujiashi', 'r_yaozhiyu', 'n_badaguan_def', 'n_haida_def', 'r_jiangyukai', 'r_shengmuze'] },
  { id: 18, district: 2, name: '李沧虎山联', ovr: 910, stadium: '李沧虎山球场' },
  { id: 19, district: 7, name: '胶州胶澳劲旅', ovr: 948, stadium: '胶州体育中心' },
  { id: 20, district: 9, name: '莱西月湖代表队', ovr: 980, stadium: '莱西体育中心' },
  { id: 21, district: 0, name: '青岛1980', ovr: 1020, stadium: '天泰体育场', colors: ['#1e3a8a', '#f59e0b'],
    signatureLineup: ['n_tiantai_atk', 'r_chenshihao', 'n_pingdu_atk', 'r_shinan_mid', 'n_qingda_mid', 'r_lizongru', 'r_huangyuxuan', 'r_yangminjie', 'n_jimo_def', 'r_liuzhicheng', 'n_guoxin_gk'] },
  { id: 22, district: 3, name: '崂山石老人', ovr: 1080, stadium: '国信体育场' },
  { id: 23, district: 5, name: '青岛半岛', ovr: 1150, stadium: '白沙湾足球基地', colors: ['#0284c7', '#fbbf24'],
    signatureLineup: ['n_baisha_atk', 'r_jiaweiwei', 'r_yangcong', 'r_mengjingchao', 'r_weizixian', 'r_xiechuyun', 'r_wangqiao', 'r_xihaian_def', 'n_hushan_def', 'r_jiangyukai', 'r_lisuda'] },

  // === L0 扩军槽（id=24）===
  { id: 24, district: 0, name: '市南栈桥海风', ovr: 488, stadium: '天泰体育场', colors: ['#1962b9', '#efb345'] },

  // === L3 青岛城市超级联赛（青超争霸，id=25..32）===
  {
    id: 25, district: 9, name: '追风少年', ovr: 1190, stadium: '莱西体育中心', coach: '曲波',
    colors: ['#0ea5e9', '#ffffff'],
    signatureLineup: ['r_zhuifeng_atk', 'sr_liuguobao', 'r_dengjiajie', 'sr_jinyonghao', 'r_xiechuyun', 'r_weizixian', 'r_yangminjie', 'r_huangyuxuan', 'r_wangqiao', 'r_liuzhicheng', 'r_lisuda'],
  },
  {
    id: 26, district: 1, name: '市北代表队', ovr: 1230, stadium: '弘诚体育场',
    colors: ['#2563eb', '#f8fafc'],
    signatureLineup: ['sr_wangguanqiao', 'r_chenshihao', 'n_taidong_atk', 'sr_zhoujianyi', 'r_lizongru', 'n_hongcheng_mid', 'sr_daibowei', 'sr_sunxu', 'r_yaozhiyu', 'r_jiangyukai', 'r_wangyihong'],
  },
  {
    id: 27, district: 1, name: '青岛鲲鹏', ovr: 1275, stadium: '天泰体育场',
    colors: ['#1d4ed8', '#facc15'],
    signatureLineup: ['sr_songwenjie', 'sr_liuxinyu', 'r_yangcong', 'sr_cheshiwei', 'sr_yanzhuobin', 'r_wenzhengkuan', 'r_kunpeng_def', 'sr_liujiashen', 'sr_sunzhengao', 'r_yaozhiyu', 'sr_liujun'],
  },
  {
    id: 28, district: 5, name: '青岛大齐', ovr: 1320, stadium: '白沙湾足球基地',
    colors: ['#0f766e', '#fde047'],
    signatureLineup: ['sr_maywind_atk', 'r_jiaweiwei', 'r_lvkairui', 'r_daqi_mid', 'sr_nansong', 'r_mengjingchao', 'r_fuli_def', 'r_xihaian_def', 'sr_wanggengrui', 'r_wangqiao', 'r_pingdu_gk'],
  },
  {
    id: 29, district: 0, name: '五月的风', ovr: 1365, stadium: '天泰体育场',
    colors: ['#dc2626', '#fde047'],
    signatureLineup: ['sr_maywind_atk', 'sr_chenjiaqi', 'sr_liuxinyu', 'sr_helonghai', 'sr_limingfan', 'r_shinan_mid', 'sr_lihailong', 'sr_liujiashen', 'r_kunpeng_def', 'sr_dinghaifeng', 'sr_zhangdonghai'],
  },
  {
    id: 30, district: 3, name: '崂山港帆', ovr: 1410, stadium: '国信体育场',
    colors: ['#0369a1', '#38bdf8'],
    signatureLineup: ['ssr_zhujianrong', 'sr_songwenjie', 'sr_liuguobao', 'sr_gangfan_mid', 'sr_maiwulan', 'sr_jinyonghao', 'sr_sunzhengao', 'ssr_dongyu', 'r_huangyuxuan', 'r_kunpeng_def', 'sr_liushibo'],
  },
  {
    id: 31, district: 0, name: '市南代表队', ovr: 1455, stadium: '天泰体育场',
    colors: ['#1e40af', '#fbbf24'],
    signatureLineup: ['ssr_zhujianrong', 'sr_maywind_atk', 'sr_songwenjie', 'r_shinan_mid', 'sr_abduhelil', 'sr_chenzitong', 'sr_dinghaifeng', 'sr_liujiashen', 'sr_daibowei', 'sr_lihailong', 'sr_zhangdonghai'],
  },
  {
    id: 32, district: 8, name: '平度永大', ovr: 1500, stadium: '平度奥体中心', coach: '宋黎辉',
    colors: ['#b91c1c', '#facc15'],
    signatureLineup: ['sr_likai', 'sr_baihereman', 'r_zhuifeng_atk', 'sr_tianyong', 'sr_malong', 'sr_chenzitong', 'sr_qitianyu', 'sr_sunxu', 'r_kunpeng_def', 'sr_daibowei', 'r_pingdu_gk'],
  },

  // === L4 岛城职业巅峰联赛（岛城巅峰，id=33..40）===
  {
    id: 33, district: 4, name: '青岛复力', ovr: 1550, stadium: '白沙湾足球基地', coach: '殷铁生',
    colors: ['#047857', '#facc15'],
    signatureLineup: ['sr_lijinrong', 'sr_baihereman', 'sr_maywind_atk', 'r_fuli_mid', 'sr_tianyong', 'sr_malong', 'r_fuli_def', 'sr_qitianyu', 'r_xihaian_def', 'sr_dinghaifeng', 'sr_fuli_gk'],
  },
  {
    id: 34, district: 0, name: '青岛红狮', ovr: 1600, stadium: '天泰体育场', coach: '张洋',
    colors: ['#b71c1c', '#f5c542'],
    signatureLineup: ['sr_chenjiaqi', 'sr_wangguanqiao', 'r_chenshihao', 'sr_abduhelil', 'sr_chenzitong', 'sr_zhoujianyi', 'sr_daibowei', 'sr_sunxu', 'r_huangyuxuan', 'r_yangminjie', 'sr_zhangdonghai'],
  },
  {
    id: 35, district: 5, name: '城阳青春基地联', ovr: 1650, stadium: '白沙湾足球基地',
    colors: ['#0284c7', '#a7f3d0'],
    signatureLineup: ['ssr_kuangzhaolei', 'ssr_bunyamin', 'ssr_afrden', 'sr_maiwulan', 'sr_jinyonghao', 'sr_helonghai', 'r_yangminjie', 'r_wangqiao', 'r_liuzhicheng', 'sr_wanggengrui', 'ssr_lihao'],
  },
  {
    id: 36, district: 3, name: '青岛黄海功勋', ovr: 1705, stadium: '国信体育场',
    colors: ['#ca8a04', '#1e3a8a'],
    signatureLineup: ['ssr_zhujianrong', 'ssr_wangziming', 'sr_songwenjie', 'ssr_wangyongpo', 'ssr_linchuangyi', 'ssr_pengxinli', 'ssr_liujunshuai', 'ssr_songlong', 'ssr_dongyu', 'sr_liujiashen', 'ssr_mupengfei'],
  },
  {
    id: 37, district: 4, name: '青岛西海岸', ovr: 1760, stadium: '西海岸大学城体育场', coach: '郑智',
    colors: ['#1565c0', '#f59e0b'],
    signatureLineup: ['ur_aziz', 'ur_davidson', 'ssr_nelson', 'ssr_resende', 'ssr_zhangxiuwei', 'ssr_pengxinli', 'ur_memisevic', 'ssr_bruno', 'ssr_zhangchengdong', 'ssr_zhaohonglue', 'ssr_lihao'],
  },
  {
    id: 38, district: 5, name: '青岛海牛', ovr: 1815, stadium: '青春足球场', coach: '米兰·里斯蒂奇',
    colors: ['#e65100', '#d32f2f'],
    signatureLineup: ['ur_strandberg', 'ssr_yeboah', 'ssr_kuangzhaolei', 'ssr_edjouma', 'ssr_messaoudi', 'ssr_luosenwen', 'ur_andjelkovic', 'ssr_liujunshuai', 'ssr_jinyangyang', 'ssr_songlong', 'ssr_mupengfei'],
  },
  {
    id: 39, district: 3, name: '岛城十区全明星', ovr: 1865, stadium: '国信体育场',
    colors: ['#1d4ed8', '#38bdf8'],
    signatureLineup: ['ur_aziz', 'ur_strandberg', 'ssr_wangziming', 'ssr_wangyongpo', 'ssr_nelson', 'ssr_edjouma', 'ur_andjelkovic', 'ur_memisevic', 'ssr_liujunshuai', 'ssr_zhangchengdong', 'ssr_lihao'],
  },
  {
    id: 40, district: 0, name: '青岛02黄金一代', ovr: 1920, stadium: '天泰体育场', coach: '02功勋教练组',
    colors: ['#c62828', '#ffd54f'],
    signatureLineup: ['ur_sumaozhen', 'ur_qubo', 'ur_yudabao', 'ur_jiangning', 'ur_zhenglong', 'ur_lixiaopeng', 'ur_liujian', 'ur_zouzheng', 'ur_gaoyao', 'ssr_liujunshuai', 'ur_yangjun'],
  },
]

// 99 席岛城百强争霸榜（#1 → #99 独立 entryId，战力平滑递减，100% 唯一无重名）
export const arenaClubs: readonly (readonly [number, string])[] = [
  // #1 - #10：岛城殿堂十强
  [0, '青岛02黄金一代'], [5, '青岛海牛'], [4, '青岛西海岸'], [3, '岛城十区全明星'], [3, '青岛黄海功勋'],
  [0, '青岛红狮'], [4, '青岛复力'], [8, '平度永大'], [3, '崂山港帆'], [0, '五月的风'],
  // #11 - #35：十区争霸代表队 + 青超/青甲劲旅 + 职业U21梯队（25队）
  [4, '西海岸新区队'], [0, '市南区代表队'], [8, '平度市代表队'], [1, '市北区代表队'], [3, '崂山区代表队'],
  [5, '城阳区代表队'], [2, '李沧区代表队'], [6, '即墨区代表队'], [7, '胶州市代表队'], [9, '莱西市代表队'],
  [5, '青岛大齐'], [1, '青岛鲲鹏'], [9, '追风少年'], [1, '青岛樱花'], [5, '青岛半岛'],
  [0, '青岛1980'], [5, '海牛U21梯队'], [4, '西海岸U21梯队'], [0, '红狮青年近卫'], [5, '城阳青春基地联'],
  [3, '崂山石老人'], [7, '胶州胶澳劲旅'], [2, '李沧虎山联'], [6, '即墨蓝谷航海'], [9, '莱西月湖联'],
  // #36 - #70：高校名校、老字号行业与地标劲旅（35队）
  [0, '海大鱼山联'], [3, '青大浮山联'], [1, '青科四方联'], [4, '青理工嘉陵江'], [1, '青港码头联'],
  [1, '四方机车老友'], [1, '登州路啤酒街'], [1, '台东步行街联'], [1, '浮山后劲旅'], [3, '麦岛海浪'],
  [0, '团岛湾畔'], [4, '薛家岛海风'], [5, '流亭空港联'], [6, '鳌山卫海湾'], [7, '胶东临空联'],
  [0, '栈桥老城联'], [0, '奥帆中心联'], [0, '五四潮汐队'], [0, '信号山飞鹰'], [0, '小鱼山绿茵'],
  [3, '北九水山魂'], [3, '金家岭精英'], [3, '仰口浪潮队'], [3, '流清湾海风'], [4, '唐岛湾劲旅'],
  [4, '星光岛联队'], [4, '凤凰岛海风'], [4, '琅琊台先锋'], [5, '白沙湾精英'], [5, '红岛海潮联'],
  [5, '城阳一中校友'], [2, '青岛二中校友'], [2, '世园绿茵联'], [6, '即墨温泉联'], [7, '胶州少海联'],
  // #71 - #99：十区草根野球与社区联队（29队）
  [8, '平度同和青训'], [9, '莱西沽河联'], [1, '市北实验青训'], [4, '西海岸灵山卫'], [2, '李村河社区队'],
  [0, '市南八大关'], [1, '市北海泊河'], [2, '李沧沧口老街'], [3, '崂山沙子口'], [5, '城阳白沙湾草根'],
  [4, '西海岸金沙滩'], [6, '即墨古城联'], [0, '市南栈桥海风'], [1, '市北邮轮母港'], [2, '李沧十梅庵联'],
  [3, '崂山巨峰草根'], [4, '西海岸古镇口'], [5, '城阳惜福镇联'], [6, '即墨田横岛联'], [7, '胶州上合港联'],
  [8, '平度大泽山队'], [9, '莱西姜山湿地'], [0, '市南汇泉湾队'], [1, '市北小港海浪'], [2, '李沧百果山队'],
  [3, '崂山太清社区'], [4, '西海岸积米崖'], [6, '即墨墨水河队'], [7, '胶州三里河队'],
] as const

// 创队页十区市 2026 真实足球名片与主场元数据（默认主副色全部避开同区 L0 对手主色）
export const districtMeta: readonly DistrictMeta[] = [
  {
    name: '市南',
    stadium: '天泰体育场',
    coords: "36°03'N · 120°20'E",
    built: '1933 始建 · 百年老天泰',
    landmark: '栈桥 · 汇泉湾 · 八大关',
    presetName: '海牛焰橙白',
    colors: ['#e65100', '#f4f7fb'],
    silhouette: 'tiantai',
  },
  {
    name: '市北',
    stadium: '弘诚体育场',
    coords: "36°05'N · 120°21'E",
    built: '老城热土 · 登州路看球文化',
    landmark: '登州路 · 海泊河 · 台东',
    presetName: '红狮赤金',
    colors: ['#c63a43', '#efb345'],
    silhouette: 'bowl',
  },
  {
    name: '李沧',
    stadium: '李沧虎山球场',
    coords: "36°09'N · 120°26'E",
    built: '草根摇篮 · 校园青训沃土',
    landmark: '沧口 · 虎山 · 李村河',
    presetName: '沧口深青白',
    colors: ['#16736b', '#f4f7fb'],
    silhouette: 'park',
  },
  {
    name: '崂山',
    stadium: '国信体育场',
    coords: "36°06'N · 120°27'E",
    built: '钻石穹顶 · 海风看台',
    landmark: '石老人 · 浮山湾 · 沙子口',
    presetName: '海浪蓝白',
    colors: ['#1962b9', '#ffffff'],
    silhouette: 'diamond',
  },
  {
    name: '西海岸新区',
    stadium: '西海岸大学城体育场',
    coords: "35°53'N · 120°03'E",
    built: '2026中超主场 · 争霸赛冠军',
    landmark: '金沙滩 · 唐岛湾 · 灵山湾',
    presetName: '西海岸绿金',
    colors: ['#157a5b', '#f0be67'],
    silhouette: 'modern',
  },
  {
    name: '城阳',
    stadium: '青春足球场',
    coords: "36°16'N · 120°23'E",
    built: '5万人专业球场 · 白沙湾基地',
    landmark: '青春足球场 · 白沙湾 · 红岛',
    presetName: '海牛橙蓝',
    colors: ['#e65100', '#164e96'],
    silhouette: 'qingchun',
  },
  {
    name: '即墨',
    stadium: '即墨创智体育场',
    coords: "36°23'N · 120°30'E",
    built: '蓝谷航海 · 古城新势力',
    landmark: '即墨古城 · 鳌山湾 · 蓝谷',
    presetName: '碧海青金',
    colors: ['#183b5e', '#e3b04b'],
    silhouette: 'modern',
  },
  {
    name: '胶州',
    stadium: '胶州体育中心',
    coords: "36°16'N · 120°02'E",
    built: '少海绿茵 · 胶澳劲旅',
    landmark: '少海 · 上合示范区 · 三里河',
    presetName: '胶澳墨绿金',
    colors: ['#186a4d', '#e8b857'],
    silhouette: 'bowl',
  },
  {
    name: '平度',
    stadium: '平度奥体中心',
    coords: "36°46'N · 119°58'E",
    built: '2026青超冠军 · 平度永大主场',
    landmark: '大泽山 · 现河 · 奥体中心',
    presetName: '永大赤金',
    colors: ['#b91c1c', '#f2be42'],
    silhouette: 'bowl',
  },
  {
    name: '莱西',
    stadium: '莱西体育中心',
    coords: "36°52'N · 120°31'E",
    built: '追风少年青训 · 月湖热土',
    landmark: '莱西湖 · 月湖 · 姜山湿地',
    presetName: '追风天蓝白',
    colors: ['#0284c7', '#ffffff'],
    silhouette: 'park',
  },
]

export const districtDefaultColors: readonly [string, string][] = districtMeta.map((d) => [
  d.colors[0],
  d.colors[1],
])

// 创队页十区市 2026 真实足球名片
export const districtCards: readonly string[] = [
  '市南：百年老天泰 · 02足协杯圣地 · 2026城市争霸赛亚军',
  '市北：弘诚体育场 · 青岛鲲鹏与登州路看球文化大本营',
  '李沧：李沧虎山球场 · 沧口老街草根与校园足球沃土',
  '崂山：国信体育场 · 2025青超冠军崂山港帆与海风看台',
  '西海岸：大学城体育场 · 2026中超西海岸主场 & 争霸赛冠军',
  '城阳：青春足球场 & 白沙湾基地 · 2026中超青岛海牛主场',
  '即墨：即墨创智体育场 · 蓝谷航海与古城足球新势力',
  '胶州：胶州体育中心 · 少海胶澳劲旅与临空绿茵活力区',
  '平度：平度奥体中心 · 2026青超冠军平度永大 & 争霸赛季军',
  '莱西：莱西体育中心 · 曲波追风少年青训与月湖足球热土',
]

// 岛城绿茵图鉴：岛城赛纪 4 张科普卡
export const chronicleCards: readonly ChronicleCard[] = [
  {
    title: '2026 青岛三大职业俱乐部',
    subtitle: '中超双雄德比 · 中乙红狮坚守老天泰',
    body: '青岛海牛坐镇城阳青春足球场，由米兰·里斯蒂奇执教；青岛西海岸扎根大学城体育场，由郑智率队征战中超；青岛红狮坚守百年天泰体育场征战中乙。三队齐辉构成中国足坛罕见的「一城三职业」版图。',
  },
  {
    title: '青岛城市足球联赛（青丙至青超）',
    subtitle: '免报名费草根起步 · 四级阶梯直通中冠',
    body: '青岛市足协打造全国标杆业余体系：对参赛球队免收报名费与保证金，近 70 支社会俱乐部按青丙→青乙→青甲→青超四级升降流动。青超 8 强双循环优胜者直通中冠，平度永大、青岛复力、崂山港帆、五月的风、青岛鲲鹏等豪强云集。',
  },
  {
    title: '2026 首届青岛城市足球争霸赛',
    subtitle: '十区市一区一队 · 主客场点燃全城德比',
    body: '首届争霸赛打破集中赛会制，十区市全部独立组队展开全赛季主客场对决。2026 年 12 月收官战中，由殷铁生挂帅、复力为班底的西海岸新区队夺冠，市南队摘银，宋黎辉执教的平度永大班底平度队斩获季军。',
  },
  {
    title: '百年足球城与 2002 足协杯荣光',
    subtitle: '红瓦绿树间的绿茵基因与市长杯摇篮',
    body: '青岛现代足球始于 1920 年代。2002 年青岛队勇夺中国足协杯冠军铸就城市丰碑；数十年不间断的「市长杯」校园联赛与白沙湾连片足球基地，先后走出宿茂臻、曲波、姜宁、郑龙、邹正、刘健、于大宝等几代国脚。',
  },
]

// 按俱乐部名称反查完整 RealClubDef（用于百强榜复刻真实球队配色与首发班底）
export const realClubByName: Readonly<Record<string, RealClubDef>> = Object.fromEntries(
  realClubs.map((c) => [c.name, c]),
)
