(function (global) {
  'use strict';

  const InkCraft = (global.InkCraft = global.InkCraft || {});

  const BUILTIN_FONTS = [
    {
      id: 'honglei',
      name: '鸿雷小纸条青春体（自然手写推荐）',
      primary: 'HongleiXiaozhitiao',
      family: '"HongleiXiaozhitiao", "YozaiHand", "KaiTi", cursive, serif',
      badge: '推荐',
    },
    {
      id: 'hanchan',
      name: '寒蝉手拙体（真实日常拙朴笔迹）',
      primary: 'HanchanShouzhuo',
      family: '"HanchanShouzhuo", "YozaiHand", "KaiTi", cursive, serif',
      badge: '实拍',
    },
    {
      id: 'likejianjian',
      name: '栗壳坚坚体（清秀硬笔手写）',
      primary: 'LikeJianJianTi',
      family: '"LikeJianJianTi", "YozaiHand", "KaiTi", cursive, serif',
      badge: '清秀',
    },
    {
      id: 'yozai',
      name: '悠哉手写体（开源 SIL OFL · 简体全字库）',
      primary: 'YozaiHand',
      family: '"YozaiHand", "JasonHand1", "KaiTi", cursive, serif',
      badge: '开源',
    },
    {
      id: 'jason1',
      name: '清松手写体 1（开源 SIL OFL · 圆珠笔日常）',
      primary: 'JasonHand1',
      family: '"JasonHand1", "YozaiHand", "KaiTi", cursive, serif',
      badge: '开源',
    },
    {
      id: 'jason2',
      name: '清松手写体 2（开源 SIL OFL · 隽秀笔记）',
      primary: 'JasonHand2',
      family: '"JasonHand2", "YozaiHand", "KaiTi", cursive, serif',
      badge: '开源',
    },
    {
      id: 'stxingkai',
      name: '华文行楷（系统本地毛笔行楷）',
      primary: null,
      family: '"STXingkai", "FZShuTi", "KaiTi", serif',
      badge: '系统',
    },
    {
      id: 'kaiti',
      name: '标准楷体（系统本地工整楷书）',
      primary: null,
      family: '"KaiTi", "STKaiti", "FangSong", serif',
      badge: '系统',
    },
    {
      id: 'en-hand',
      name: 'Ink Free / Segoe Script（英文专用手写）',
      primary: null,
      family: '"Ink Free", "Segoe Script", "Bradley Hand", "YozaiHand", cursive',
      badge: '英文',
    },
  ];

  const INK_COLORS = [
    { name: '深黑色（默认）', value: '#1a1b1f' },
    { name: '自然炭黑', value: '#2a2d34' },
    { name: '蓝黑中性笔', value: '#1f3052' },
    { name: '经典圆珠蓝', value: '#234a91' },
    { name: '深铅笔灰', value: '#4a4e55' },
    { name: '批改红笔', value: '#9e2e2e' },
  ];

  const REAL_PAPER_TEMPLATES = [
    { id: 'real-notebook', name: '实拍横线笔记本 1', desc: 'P1/P2 自动交替不同实拍图' },
    { id: 'real-notebook-2', name: '实拍横线笔记本 2', desc: '新实拍视角 · 可单用或配 P2' },
    { id: 'real-a4-blank', name: '实拍空白 A4 纸', desc: '自然纸褶阴影 · 实拍白纸' },
    { id: 'custom', name: '上传自定义实拍纸', desc: '导入你自己的纸张照片' },
  ];

  const ELECTRONIC_PAPER_TEMPLATES = [
    { id: 'lined-white', name: '经典横线本', desc: '淡蓝横线 + 红边线' },
    { id: 'lined-cream', name: '护眼米黄本', desc: '暖米纸底 + 柔棕横线' },
    { id: 'grid-green', name: '400字方格稿纸', desc: '标准绿格作文稿纸' },
    { id: 'letter-red', name: '红线手写信笺', desc: '淡红信纸 + 复古边框' },
    { id: 'blank-white', name: '纯白 A4 纸', desc: '无格线自由排版' },
  ];

  const PAPER_TEMPLATES = [...REAL_PAPER_TEMPLATES, ...ELECTRONIC_PAPER_TEMPLATES];

  function isRealPhotoPaper(paperType) {
    return (
      paperType === 'real-notebook' ||
      paperType === 'real-notebook-2' ||
      paperType === 'real-a4-blank' ||
      paperType === 'custom'
    );
  }

  const SAMPLE_TEXTS = {
    notes: `《人类简史》读书笔记

一、认知革命与虚构故事的力量
人类之所以能够突破一百五十人的社群上限，并非因为个体在体力或脑容量上远超其他灵长类动物，而是因为智人拥有一种独特的能力——谈论并不客观存在的事物。

通过共同相信国家、货币、法律与公司等“想象的秩序”，成千上万彼此陌生的个体得以围绕同一套规则展开精密协作。历史上的每一次重大跃迁，本质上都是协作网络与叙事共识的升级。

二、农业革命：效率的陷阱？
传统观念常把农业革命视为人类迈向文明的伟大进步，但从个体福祉的维度重新审视，定居农耕并未立即带来更轻松的生活。相反，人类饮食结构变得单一，劳动时间大幅拉长，对气候与收成的依赖反而加剧了焦虑。

三、思考与启发
阅读历史的意义，不在于记住枯燥的年份，而在于意识到我们习以为常的许多规则、观念与生活方式，其实都是历史偶然演化的产物。当我们看清了边界的由来，才真正拥有了重新想象未来的自由。`,

    essay: `关于慢下来这件事

在这个信息以秒刷新的时代里，“快”似乎成了唯一被默许的节奏。人们习惯倍速播放视频，习惯三分钟看完一部电影，也习惯在匆忙的日程表里，把思考压缩成零碎的几秒钟。

直到某个雨后的傍晚，我在书桌前铺开一张纸，提笔写下几行字，才突然意识到：笔尖划过纸面时那种细微的沙沙声，竟然让人格外安心。字写得快了会飘，慢了又容易滞涩，唯有呼吸与手腕找到恰当的节奏，整页纸才会透出一种沉静的气息。

也许我们真正需要的，并不是彻底逃离忙碌的生活，而是在每天的缝隙里，为自己保留一小段不被打扰的时间。去认真读完一篇文章，去慢慢写完一页笔记，把漂浮在半空的心绪重新安放回纸面之上。`,

    letter: `展信佳：

好久没有提笔给你写信了。今天窗外的阳光正好，斜斜地落在书桌一角，忽然想起去年秋天我们在梧桐树下聊天的那个下午，便顺手找出一张信纸，写几句近况给你。

最近的工作依然很忙，但比前阵子从容了许多。学会了不再把所有焦虑都塞进同一天里，周末偶尔去公园散散步、逛逛旧书店，日子倒也多了几分温柔的质感。

听说你那边最近降温了，早晚记得添衣。等忙完这一阵，找个晴朗的周末约着见一面吧，一起喝杯热茶，把积攒了许久的话慢慢说完。

祝一切顺遂，常乐安康。

友 敬上
十二月七日 夜`,

    english: `Reading Notes — On Creative Craft

Good craftsmanship rarely announces itself loudly. Instead, it reveals itself in the quiet details: the natural rhythm of spacing, the gentle imperfection of a hand-drawn line, and the warmth of paper catching afternoon light.

When digital tools try too hard to be mathematically perfect, they often lose the subtle humanity that makes a handwritten page feel alive. By introducing small variations in alignment, pen pressure, and occasional crossed-out slips, ordinary text transforms into something personal and tactile.`,
  };

  const DEFAULT_CONFIG = {
    fontId: 'honglei',
    inkColor: '#1a1b1f',
    fontSize: 25,
    lineHeight: 42,
    letterSpacing: -1,
    marginTop: 94,
    marginBottom: 76,
    marginLeft: 76,
    marginRight: 64,
    baselineOffset: -5,
    firstLineIndent: true,

    // Natural handwriting & optical realism
    posJitterX: 1.5,
    posJitterY: 1.6,
    rotJitter: 2.4,
    sizeJitter: 5.5,
    lineSlope: 0.3,
    lineWave: 1.6,
    inkVariation: 24,
    inkSoftness: 50,
    penSlant: 4,
    strikeProb: 0.8,
    strikeStyle: 'mixed',

    // Paper & camera FX
    paperType: 'real-notebook',
    stampEnabled: true,
    stampText: '26   12    7',
    stampFirstPageOnly: true,
    stampFontSize: 19,
    stampX: 67.8, // % of page width (top-right default)
    stampY: 23.3, // % of page height (aligns cleanly with notebook Date slot)
    paperGrain: 22,
    photoLighting: 0,
    handShadow: 0,
    cameraNoise: 12,
    perspectiveStrength: 0,
    perspectiveTiltX: 0.25,
    perspectiveTiltY: -0.15,
    deskColor: '#d9d1c3',

    // Output
    exportDpi: 300,
    seed: 202612,
  };

  const PRESETS = [
    {
      id: 'real-notebook-gel',
      name: '小纸条青春笔记',
      desc: '实拍横线本 · 鸿雷小纸条 · 深黑笔',
      patch: {
        paperType: 'real-notebook',
        fontId: 'honglei',
        inkColor: '#1a1b1f',
        fontSize: 25,
        letterSpacing: -1,
        baselineOffset: -5,
        posJitterX: 1.5,
        posJitterY: 1.6,
        rotJitter: 2.4,
        sizeJitter: 5.5,
        lineSlope: 0.3,
        lineWave: 1.6,
        inkVariation: 24,
        inkSoftness: 50,
        penSlant: 4,
        strikeProb: 0.8,
        strikeStyle: 'mixed',
        stampEnabled: true,
        stampX: 67.8,
        stampY: 23.3,
        photoLighting: 0,
        handShadow: 0,
        cameraNoise: 12,
        perspectiveStrength: 0,
      },
    },
    {
      id: 'real-notebook-hanchan',
      name: '寒蝉手拙实拍风',
      desc: '实拍横线本 · 寒蝉手拙体 · 深黑笔',
      patch: {
        paperType: 'real-notebook',
        fontId: 'hanchan',
        inkColor: '#1a1b1f',
        fontSize: 24,
        letterSpacing: -1,
        baselineOffset: -5,
        posJitterX: 1.7,
        posJitterY: 1.8,
        rotJitter: 2.6,
        sizeJitter: 6.0,
        lineSlope: 0.35,
        lineWave: 1.8,
        inkVariation: 26,
        inkSoftness: 50,
        penSlant: 4,
        strikeProb: 1.0,
        strikeStyle: 'single',
        stampEnabled: true,
        stampX: 67.8,
        stampY: 23.3,
        photoLighting: 0,
        handShadow: 0,
        cameraNoise: 12,
        perspectiveStrength: 0,
      },
    },
    {
      id: 'real-blank-a4',
      name: '实拍白纸手写稿',
      desc: '实拍空白 A4 · 栗壳坚坚体 · 深黑笔',
      patch: {
        paperType: 'real-a4-blank',
        fontId: 'likejianjian',
        inkColor: '#1a1b1f',
        fontSize: 25,
        lineHeight: 42,
        letterSpacing: -1,
        marginTop: 94,
        marginBottom: 88,
        marginLeft: 86,
        marginRight: 72,
        baselineOffset: 0,
        posJitterX: 1.6,
        posJitterY: 1.8,
        rotJitter: 2.5,
        sizeJitter: 5.5,
        lineSlope: 0.35,
        lineWave: 1.8,
        inkVariation: 24,
        inkSoftness: 48,
        penSlant: 4,
        strikeProb: 0.8,
        strikeStyle: 'mixed',
        stampX: 68,
        stampY: 8.5,
        photoLighting: 0,
        handShadow: 0,
        cameraNoise: 10,
        perspectiveStrength: 0,
      },
    },
    {
      id: 'grid-essay',
      name: '电子400字稿纸',
      desc: '电子绿格稿纸 · 悠哉手写体 · 深黑笔',
      patch: {
        paperType: 'grid-green',
        fontId: 'yozai',
        inkColor: '#1a1b1f',
        fontSize: 23,
        lineHeight: 44,
        letterSpacing: -1,
        marginTop: 108,
        marginBottom: 112,
        marginLeft: 68,
        marginRight: 68,
        baselineOffset: 0,
        posJitterX: 1.3,
        posJitterY: 1.4,
        rotJitter: 2.0,
        sizeJitter: 4.0,
        lineSlope: 0.1,
        lineWave: 0.7,
        inkVariation: 18,
        inkSoftness: 20,
        penSlant: 2,
        strikeProb: 0.6,
        strikeStyle: 'double',
        stampX: 68,
        stampY: 8.5,
        paperGrain: 22,
        photoLighting: 16,
        handShadow: 0,
        cameraNoise: 8,
        perspectiveStrength: 0,
      },
    },
  ];

  InkCraft.presets = {
    BUILTIN_FONTS,
    INK_COLORS,
    REAL_PAPER_TEMPLATES,
    ELECTRONIC_PAPER_TEMPLATES,
    PAPER_TEMPLATES,
    isRealPhotoPaper,
    SAMPLE_TEXTS,
    DEFAULT_CONFIG,
    PRESETS,
  };
})(window);
