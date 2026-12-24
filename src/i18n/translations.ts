import type { AmbientMood, OrnamentColorId, SceneRealm, SongId } from '../state/cardState';

export type Locale = 'zh' | 'en';

export type StampId =
  | 'shake-snow'
  | 'sky-wish'
  | 'light-tree'
  | 'hang-wish'
  | 'gift-open'
  | 'enter-cabin'
  | 'stocking'
  | 'fox'
  | 'cozy-hearth'
  | 'frost-draw';

export interface StampCopy {
  title: string;
  clue: string;
  doneNote: string;
}

export interface TranslationPack {
  docTitle: string;
  envelopeKicker: string;
  envelopeSub: string;
  envelopeCue: string;
  envelopeAria: string;
  openingFor: (name: string) => string;
  openingTitle: string;
  openingSubOutdoor: string;
  openingSubIndoor: string;
  openingCtaOutdoor: string;
  openingCtaIndoor: string;
  brandTitle: string;
  brandFor: (name: string) => string;
  plaqueFor: (name: string) => string;
  plaqueDateLine: string;
  enablePhoneShake: string;
  phoneShakeEnabledToast: string;
  letterBtn: string;
  shareBtn: string;
  huntBtn: string;
  sleighQuickBtn: string;
  frostQuickBtn: string;
  landscapeEnterBtn: string;
  landscapeExitBtn: string;
  landscapeTipToast: string;
  moodAria: string;
  stepInside: string;
  stepOutside: string;
  shakeSnow: string;
  hangWish: string;
  lightTree: string;
  music: string;
  playing: string;
  pause: string;
  play: string;
  importAudioBtn: string;
  audioModeOriginal: string;
  audioModeFallback: string;
  audioImportedToast: (count: number) => string;
  wishTrayLabel: string;
  wishCount: (count: number) => string;
  snowTrayLabel: string;
  snowPresets: {
    off: string;
    light: string;
    cozy: string;
    heavy: string;
    blizzard: string;
  };
  colors: Record<OrnamentColorId, string>;
  songs: Record<SongId, string>;
  songShort: Record<SongId, string>;
  moods: Record<AmbientMood, string>;
  realms: Record<SceneRealm, string>;
  defaultHintOutdoor: string;
  defaultHintIndoor: string;
  hover: {
    enterCabin: string;
    exitCabin: string;
    openLetter: string;
    fireplace: string;
    stocking: string;
    cat: string;
    windowSleigh: string;
    miniGlobe: string;
    carousel: string;
    teddy: string;
    snowman: string;
    candle: string;
    drum: string;
    painting: string;
    bookshelf: string;
    fox: string;
    telescope: string;
    train: string;
    lamp: string;
    cocoa: string;
    gramophone: string;
    piano: string;
    nutcracker: string;
    clock: string;
    gift: string;
    star: string;
    ornament: string;
    treeSurface: string;
  };
  toasts: {
    wishModeHint: string;
    wishHung: string;
    wishMilestone: string;
    fireplaceStoked: string;
    stockingPopped: string;
    catPetted: string;
    sleighSummoned: string;
    miniGlobeShaken: string;
    carouselSwitched: (songName: string) => string;
    teddyHugged: string;
    snowmanBooped: string;
    candlesOn: string;
    candlesOff: string;
    drumPlayed: string;
    paintingAdmired: string;
    bookshelfRustled: string;
    foxPetted: string;
    telescopeAimed: string;
    trainBoosted: string;
    lampOn: string;
    lampOff: string;
    cocoaSipped: string;
    gramophoneSwitched: (songName: string) => string;
    pianoPlayed: string;
    nutcrackerSaluted: string;
    clockChimed: string;
    linkCopied: string;
    skyStarWished: string;
    moodSwitched: (moodName: string) => string;
    stampUnlocked: (title: string, count: number, total: number) => string;
    huntHalfMilestone: string;
    huntFinaleUnlocked: string;
  };
  hunt: {
    title: string;
    subtitle: string;
    finaleLocked: string;
    finaleUnlocked: string;
    replayFireworksBtn: string;
    stamps: Record<StampId, StampCopy>;
  };
  frost: {
    hint: string;
    refogBtn: string;
    clearBtn: string;
    backBtn: string;
  };
  letter: {
    date: string;
    salutationDefault: string;
    salutationNamed: (name: string) => string;
    returnBtn: string;
    personalizeBtn: string;
  };
  share: {
    title: string;
    subtitle: string;
    recipientLabel: string;
    recipientPlaceholder: string;
    messageLabel: string;
    messagePlaceholder: string;
    presetSolstice: string;
    presetHearth: string;
    presetMiles: string;
    fromLabel: string;
    fromPlaceholder: string;
    openingViewLabel: string;
    winterLightLabel: string;
    melodyLabel: string;
    includeOrnamentsNone: string;
    includeOrnamentsCount: (n: number) => string;
    copyLinkBtn: string;
    previewBtn: string;
  };
  defaults: {
    to: string;
    from: string;
    presets: Record<'solstice' | 'hearth' | 'miles', string>;
    giftFortunes: readonly string[];
  };
  webglFallbackTitle: string;
  webglFallbackBody: string;
}

export const TRANSLATIONS: Record<Locale, TranslationPack> = {
  zh: {
    docTitle: '玻璃中的冬夜 — 互动 3D 圣诞水晶球与壁炉木屋',
    envelopeKicker: '冬夜来信 · WINTER POST',
    envelopeSub: '一封穿过极光与初雪寄来的圣诞祝福',
    envelopeCue: '轻点信封，拆启火漆阅读圣诞祝福',
    envelopeAria: '拆启圣诞火漆信封',
    openingFor: (name) => `致 ${name}`,
    openingTitle: '玻璃中的冬夜',
    openingSubOutdoor: '极光下的初雪漫过群山与水晶球，宽敞的北欧挑高木屋里藏着小火车、钢琴、留声机与暖炉等你探索。',
    openingSubIndoor: '挑高北欧木屋里壁炉正旺，小火车绕树疾驰，还有复古留声机、钢琴与圣诞袜礼花等你互动。',
    openingCtaOutdoor: '进入 3D 圣诞水晶球',
    openingCtaIndoor: '推门进入温暖木屋',
    brandTitle: 'Merry Christmas',
    brandFor: (name) => `For ${name === '你' || !name ? 'You' : name}`,
    plaqueFor: (name) => `For ${name === '你' || !name ? 'You' : name}`,
    plaqueDateLine: 'Merry Christmas  —  Dec 25',
    enablePhoneShake: '开启手机摇雪',
    phoneShakeEnabledToast: '已开启摇一摇 — 轻轻晃动手机就能掀起漫天雪花。',
    letterBtn: '圣诞信',
    shareBtn: '送给朋友',
    huntBtn: '寻宝',
    sleighQuickBtn: '驯鹿雪橇',
    frostQuickBtn: '霜窗手绘',
    landscapeEnterBtn: '横屏',
    landscapeExitBtn: '竖屏',
    landscapeTipToast: '已切换横屏宽画幅观赏，横向握持手机体验与电脑版一致 ✨',
    moodAria: '切换冬夜天空氛围',
    stepInside: '进入木屋',
    stepOutside: '走出木屋',
    shakeSnow: '摇动飘雪',
    hangWish: '挂许愿球',
    lightTree: '点亮星树',
    music: '音乐',
    playing: '播放中',
    pause: '暂停',
    play: '播放',
    importAudioBtn: '导入音乐',
    audioModeOriginal: '原版音频播放中',
    audioModeFallback: '内置八音盒版 · 放入 public/music/ 或点右侧导入音乐',
    audioImportedToast: (count) =>
      count === 1
        ? '已导入原版音频并开始播放！'
        : `已成功导入 ${count} 首原版音频，随时切换欣赏！`,
    wishTrayLabel: '轻点树枝挂上玻璃球',
    wishCount: (n) => `${n} 个心愿`,
    snowTrayLabel: '球外雪量',
    snowPresets: {
      off: '停雪',
      light: '细雪',
      cozy: '适中',
      heavy: '大雪',
      blizzard: '暴雪',
    },
    colors: {
      crimson: '威尼斯绯红',
      gold: '香槟暖金',
      pearl: '霜雪珍珠',
      sapphire: '午夜蓝宝石',
      rose: '玫瑰古铜',
    },
    songs: {
      'santa-tell-me': 'Santa Tell Me — Ariana Grande',
      'all-i-want': 'All I Want for Christmas Is You — Mariah Carey',
      'every-summertime': 'Every Summertime — NIKI',
      'first-love': 'First Love — 宇多田ヒカル',
      'winter-without-you': 'WINTER WITHOUT YOU — XG',
    },
    songShort: {
      'santa-tell-me': '1. Santa Tell Me',
      'all-i-want': '2. All I Want...',
      'every-summertime': '3. Every Summertime',
      'first-love': '4. First Love',
      'winter-without-you': '5. WINTER WITHOUT YOU',
    },
    moods: {
      aurora: '极光午夜',
      hearth: '炉火暖冬',
      moonlit: '月光霜雪',
    },
    realms: {
      outdoor: '室外 3D 水晶雪球',
      indoor: '室内壁炉木屋',
    },
    defaultHintOutdoor: '拖动环顾雪夜与极光，点击发光木屋推门飞入客厅，或轻点树枝挂上许愿球。',
    defaultHintIndoor: '360° 自由拖动环视北欧极光木屋：点雪狐、圣诞袜礼花、望远镜、留声机切歌、钢琴、小火车与礼盒 ✨',
    hover: {
      enterCabin: '点击发光木屋，推门无缝飞入 360° 北欧极光挑高木屋',
      exitCabin: '点击全景极光木窗，无缝飞回室外 3D 水晶雪球',
      openLetter: '点击茶几上的红漆圣诞信封，展开你的专属祝福信 ✉️',
      fireplace: '点击山石壁炉，添一把雪松木柴让炉火更旺 🔥',
      stocking: '点击壁炉上的针织圣诞袜，喷出节日礼花彩带 🎉',
      fox: '轻抚炉火前羊皮毯上打盹的小雪狐，看它开心摇尾巴 🦊',
      telescope: '点击窗边黄铜天文望远镜，仰望并点亮窗外绚丽北极光 🔭🌌',
      cat: '点击炉火前戴圣诞帽的橘猫，轻抚听它发出暖呼呼的呼噜声 🐱',
      windowSleigh: '点击拱形大窗，点亮窗外极光并召唤圣诞老人驯鹿雪橇飞过夜空 🛷🌌',
      miniGlobe: '点击壁炉台上的迷你水晶球，掀起窗外鹅毛大雪 ❄️',
      carousel: '点击桌面复古旋转木马音乐盒，切换下一首原版圣诞歌曲 🎠🎵',
      teddy: '点击可爱大泰迪熊，收获一个毛茸茸的圣诞拥抱 🧸',
      snowman: '点击戴高帽的小雪人，抖落一阵清脆冬日雪花 ⛄',
      candle: '点击壁炉黄铜蜡烛，切换摇曳烛光 🕯️',
      drum: '点击树下红色复古小军鼓，敲响欢快圣诞鼓点 🥁',
      painting: '点击鎏金冬鹿油画，点亮画框里的林间星光 🖼️',
      bookshelf: '点击胡桃木满墙书架，翻落一阵冬夜童话金尘 📚',
      train: '点击树下复古蒸汽小火车，鸣笛并吐出暖暖白烟 🚂',
      lamp: '点击左侧百褶落地台灯，切换阅读角暖琥珀灯光 💡',
      cocoa: '点击棉花糖热可可与姜饼曲奇，腾起香浓冬日热气 ☕',
      gramophone: '点击复古留声机，切换下一首圣诞原声黑胶 🎵',
      piano: '点击立式钢琴，弹奏一段冬日圣诞和弦 🎹',
      nutcracker: '点击红金胡桃夹子士兵，奏响进行曲向你敬礼 💂',
      clock: '点击壁炉台古董黄铜座钟，敲响平安夜悠扬钟声 🕰️',
      gift: '点击拆开树下的苏格兰格纹礼盒，解锁冬日治愈签文 🎁',
      star: '点击伯利恒之星，释放「星光魔法」自下而上点亮整棵圣诞树 ✨',
      ornament: '点击挂好的玻璃彩球，弹奏清脆八音盒音符',
      treeSurface: '点击树枝挂上一颗璀璨玻璃许愿球 ✨',
    },
    toasts: {
      wishModeHint: '轻点圣诞树任意枝叶，即可挂上一颗玻璃许愿球。',
      wishHung: '已在圣诞树上挂好一颗璀璨玻璃许愿球。',
      wishMilestone: '挂满五颗心愿球 — 树顶伯利恒之星为你璀璨点亮！',
      fireplaceStoked: '🔥 添了一把雪松木柴，温暖的炉火与金红火星欢快腾起！',
      stockingPopped: '🎉 丝绒圣诞袜里喷出了满屋绚丽礼花与彩带！',
      catPetted: '🐱 炉火前的圣诞橘猫舒服地咪起眼睛，发出咕噜咕噜的暖心呼噜声～',
      sleighSummoned: '🛷 叮叮当！圣诞老人驾着驯鹿雪橇划过窗外绚丽的北极光夜空！',
      miniGlobeShaken: '❄️ 摇动壁炉台迷你水晶球，窗外立刻飘起漫天飞雪！',
      carouselSwitched: (songName) => `🎠 旋转木马音乐盒已切换原声曲目：${songName}`,
      teddyHugged: '🧸 大泰迪熊送你一个软乎乎、暖融融的圣诞抱抱！',
      snowmanBooped: '⛄ 轻点雪人鼻尖，抖落了一阵晶莹闪烁的小雪花！',
      candlesOn: '🕯️ 壁炉台的两支黄铜长蜡烛重新亮起温柔烛光。',
      candlesOff: '✨ 轻轻吹熄长蜡烛，只留炉火与千颗圣诞树灯温柔摇曳。',
      drumPlayed: '🥁 咚咚哒！树下的小军鼓敲响欢快的圣诞小鼓手进行曲！',
      paintingAdmired: '🖼️ 古典油画里的雪林双鹿在金色炉火映照下泛起柔和星芒。',
      bookshelfRustled: '📚 胡桃木书架飘落金色书页星尘：“愿你的每一章冬日都温暖如诗。”',
      foxPetted: '🦊 炉火前羊皮毯上的小雪狐舒服地歪了歪头，毛茸茸的白尾巴轻轻摇摆～',
      telescopeAimed: '🔭 转动黄铜观星望远镜对准窗外夜空，碧绿极光顿时在雪山之巅绚丽绽放！',
      trainBoosted: '🚂 汽笛长鸣！复古蒸汽小火车冒着白烟欢快加速绕树行驶！',
      lampOn: '💡 百褶落地台灯亮起温暖琥珀光晕，照亮书架角落。',
      lampOff: '🕯️ 关掉落地台灯，让壁炉暖火与圣诞树星芒独享整个冬夜。',
      cocoaSipped: '☕ 抿一口香浓棉花糖热可可配姜饼曲奇，暖意瞬间直达心底。',
      gramophoneSwitched: (songName) => `🎵 复古黑胶留声机已切换曲目：${songName}`,
      pianoPlayed: '🎹 琴键轻响，清澈温暖的圣诞和弦在客厅回荡。',
      nutcrackerSaluted: '💂 红金胡桃夹子士兵挺直腰杆奏响进行曲向你敬礼！',
      clockChimed: '🕰️ 壁炉古董座钟敲响平安夜钟声，金色声波缓缓荡开。',
      linkCopied: '专属圣诞链接已复制，可以直接发给朋友啦！',
      skyStarWished: '🌠 流星划过极光夜空 — 悄悄许下一个冬日心愿吧！',
      moodSwitched: (moodName) => `✨ 夜空氛围已切换为「${moodName}」`,
      stampUnlocked: (title, count, total) => `✦ 解锁冬夜印章「${title}」（${count}/${total}）`,
      huntHalfMilestone: '🎆 已收集 5 枚冬夜印章！极光夜空为你绽放半程庆祝烟花！',
      huntFinaleUnlocked: '🎆 恭喜集齐全部 10 枚冬夜印章！极光烟花大秀与圣诞雪橇为你盛大绽放！',
    },
    hunt: {
      title: '冬夜彩蛋收集册',
      subtitle: '在水晶雪球与北欧木屋中探索 10 处温暖互动，集齐印章点亮终极极光烟花大秀。',
      finaleLocked: '收集全部 10 枚印章，即可解锁漫天 3D 极光烟花终极大奖 🎇',
      finaleUnlocked: '🎉 全部 10 枚印章已点亮！你已解锁终极极光烟花与驯鹿雪橇巡游！',
      replayFireworksBtn: '🎇 重放极光烟花大秀',
      stamps: {
        'shake-snow': {
          title: '摇动初雪',
          clue: '点「摇动飘雪」或晃动水晶球掀起冬日飞雪',
          doneNote: '已掀起漫天晶莹雪花',
        },
        'sky-wish': {
          title: '流星与雪橇',
          clue: '轻点室外极光夜空召唤流星，或召唤驯鹿雪橇',
          doneNote: '已在极光下召唤流星许愿',
        },
        'light-tree': {
          title: '点亮星树',
          clue: '点击树顶伯利恒之星或「点亮星树」按钮',
          doneNote: '已唤醒圣诞树金色星光浪潮',
        },
        'hang-wish': {
          title: '悬挂许愿球',
          clue: '开启「挂许愿球」，在圣诞树枝上挂一颗玻璃彩球',
          doneNote: '已亲手挂上璀璨许愿玻璃球',
        },
        'gift-open': {
          title: '拆开圣诞礼盒',
          clue: '点击树下的格纹礼盒，收获冬日治愈签文',
          doneNote: '已解开蝴蝶结收获冬日签文',
        },
        'enter-cabin': {
          title: '推门进入木屋',
          clue: '点击发光木屋或「进入木屋」，推门飞进客厅',
          doneNote: '已推门步入温暖北欧极光木屋',
        },
        'stocking': {
          title: '圣诞袜礼花',
          clue: '点击壁炉上的针织圣诞袜，喷出节日彩带礼花',
          doneNote: '已引爆满屋缤纷金属彩带礼花',
        },
        'fox': {
          title: '轻抚小雪狐',
          clue: '轻抚壁炉前羊皮毯上打盹的白色北极小雪狐',
          doneNote: '已收获小雪狐开心摇尾巴',
        },
        'cozy-hearth': {
          title: '暖炉与热可可',
          clue: '在木屋点击壁炉添一把柴，或轻点棉花糖热可可',
          doneNote: '已享受噼啪炉火与暖心热可可',
        },
        'frost-draw': {
          title: '霜窗哈气手绘',
          clue: '在木屋点击右上角「霜窗手绘」，在起雾的极光窗上画画',
          doneNote: '已在雾气冬窗上留下专属涂鸦',
        },
      },
    },
    frost: {
      hint: '用手指或鼠标擦去冬窗雾气，透过画出的痕迹看窗外极光与飘雪 ✨',
      refogBtn: '哈气重起雾',
      clearBtn: '擦净玻璃',
      backBtn: '返回木屋',
    },
    letter: {
      date: '12月25日',
      salutationDefault: '亲爱的朋友：',
      salutationNamed: (name) => `亲爱的 ${name}：`,
      returnBtn: '回到冬夜场景',
      personalizeBtn: '定制一份发给朋友',
    },
    share: {
      title: '送给朋友',
      subtitle: '把 TA 的名字刻在 3D 黄铜底座铭牌上，封缄一封专属的冬日圣诞信。',
      recipientLabel: '收件人称呼',
      recipientPlaceholder: '例如：小满 / Elena',
      messageLabel: '圣诞祝福正文',
      messagePlaceholder: '写一段给 TA 的冬日心意……',
      presetSolstice: '静谧冬夜',
      presetHearth: '炉火之畔',
      presetMiles: '跨越山海',
      fromLabel: '你的落款',
      fromPlaceholder: '永远温暖你的朋友',
      openingViewLabel: '默认开场视角',
      winterLightLabel: '冬夜光影氛围',
      melodyLabel: '默认曲目',
      includeOrnamentsNone: '保留挂在圣诞树上的玻璃许愿球',
      includeOrnamentsCount: (n) => `保留树上已挂好的 ${n} 颗玻璃许愿球`,
      copyLinkBtn: '复制专属分享链接',
      previewBtn: '以收件人视角预览',
    },
    defaults: {
      to: '你',
      from: '愿冬夜常暖',
      presets: {
        solstice:
          '愿这个安静的冬夜带给你柔和的星光、温暖的掌心，以及所有值得珍藏的小确幸。每当日子忙碌起来，就摇一摇这颗水晶球，看雪花慢慢落下。',
        hearth:
          '在水晶球的小木屋里，总有一炉柴火静静燃着，松枝缠绕着暖黄灯光，壁炉旁始终为你留着最暖的位置。愿你拥有一个温柔、明亮的圣诞节。',
        miles:
          '纵使隔着冬日山海，也想寄给你一小捧可以捧在手心的星光与初雪。愿新的一年温柔从容，所有美好都不期而遇。',
      },
      giftFortunes: [
        '礼盒里装着：一个不用赶时间的冬日清晨，一杯热可可与窗外细雪。',
        '丝带系着的小小约定：新一年最明朗闪亮的日子，都还在前方等你。',
        '松枝下藏着的小确幸：暖烘烘的羊毛袜、雪松炉火，和最合拍的陪伴。',
        '一颗放进口袋的金色炉火星，替你挡去整个冬天的寒意。',
        '盒中附赠一张慢时光券：随时停下来，静静看一场飘落窗前的雪。',
        '折在雪梨纸里的纪念：这一年所有温柔与欢笑，都像琉璃一样被好好收藏。',
        '火漆封存的心愿：愿一件意料之外的美好小事，很快就会敲响你的门。',
        '一枚只为安宁、暖意与轻盈新开始而响的黄铜小铃铛。',
      ],
    },
    webglFallbackTitle: '圣诞快乐',
    webglFallbackBody: '本互动水晶球需要 WebGL 渲染 3D 冬夜场景，请使用支持硬件加速的现代浏览器打开此链接。',
  },
  en: {
    docTitle: 'Solstice in Glass — A Winter Keepsake',
    envelopeKicker: 'WINTER POST · DEC 25',
    envelopeSub: 'A Christmas letter drifted in from the aurora sky',
    envelopeCue: 'Tap the envelope to break the wax seal',
    envelopeAria: 'Open wax-sealed Christmas envelope',
    openingFor: (name) => `For ${name}`,
    openingTitle: 'A Winter Night, Kept in Glass',
    openingSubOutdoor: 'Snow drifts over lantern-lit pines beneath northern lights, with a vaulted timber chalet & interactive toys behind the door.',
    openingSubIndoor: 'A grand vaulted Nordic chalet glows inside with a circling steam train, upright piano, gramophone, and roaring hearth.',
    openingCtaOutdoor: 'Step into the 3D Snow Globe',
    openingCtaIndoor: 'Step inside the Chalet',
    brandTitle: 'Merry Christmas',
    brandFor: (name) => `For ${name}`,
    plaqueFor: (name) => `For ${name}`,
    plaqueDateLine: 'Merry Christmas  —  Dec 25',
    enablePhoneShake: 'Enable phone shake',
    phoneShakeEnabledToast: 'Phone shake enabled — give your phone a gentle shake for snow.',
    letterBtn: 'Letter',
    shareBtn: 'Send to a friend',
    huntBtn: 'Hunt',
    sleighQuickBtn: 'Santa Sleigh',
    frostQuickBtn: 'Frost Draw',
    landscapeEnterBtn: 'Landscape',
    landscapeExitBtn: 'Portrait',
    landscapeTipToast: 'Switched to desktop-style widescreen — turn your phone sideways ✨',
    moodAria: 'Switch winter sky mood',
    stepInside: 'Step inside',
    stepOutside: 'Step outside',
    shakeSnow: 'Shake snow',
    hangWish: 'Hang wish',
    lightTree: 'Light tree',
    music: 'Music',
    playing: 'Playing',
    pause: 'Pause',
    play: 'Play',
    importAudioBtn: 'Import music',
    audioModeOriginal: 'Playing original audio',
    audioModeFallback: 'Music box fallback — drop MP3s in public/music/ or click Import',
    audioImportedToast: (count) =>
      count === 1
        ? 'Original audio imported and playing now!'
        : `Imported ${count} original tracks — switch freely anytime!`,
    wishTrayLabel: 'Tap any branch to hang',
    wishCount: (n) => (n === 1 ? '1 wish' : `${n} wishes`),
    snowTrayLabel: 'Outer snow',
    snowPresets: {
      off: 'Off',
      light: 'Light',
      cozy: 'Cozy',
      heavy: 'Heavy',
      blizzard: 'Blizzard',
    },
    colors: {
      crimson: 'Venetian Crimson',
      gold: 'Champagne Gold',
      pearl: 'Frosted Pearl',
      sapphire: 'Midnight Sapphire',
      rose: 'Rose Copper',
    },
    songs: {
      'santa-tell-me': 'Santa Tell Me — Ariana Grande',
      'all-i-want': 'All I Want for Christmas Is You — Mariah Carey',
      'every-summertime': 'Every Summertime — NIKI',
      'first-love': 'First Love — Utada Hikaru',
      'winter-without-you': 'WINTER WITHOUT YOU — XG',
    },
    songShort: {
      'santa-tell-me': '1. Santa Tell Me',
      'all-i-want': '2. All I Want...',
      'every-summertime': '3. Every Summertime',
      'first-love': '4. First Love',
      'winter-without-you': '5. WINTER WITHOUT YOU',
    },
    moods: {
      aurora: 'Aurora Midnight',
      hearth: 'Candlelit Hearth',
      moonlit: 'Moonlit Frost',
    },
    realms: {
      outdoor: 'Outdoor Snow Globe',
      indoor: 'Indoor Hearth Parlor',
    },
    defaultHintOutdoor: 'Drag to explore the snowy night, click the glowing cabin to glide inside, or tap the tree to hang a glass ornament.',
    defaultHintIndoor: 'Drag 360° to explore our Nordic Aurora Chalet: pet the Arctic fox, pop stockings, aim the brass telescope, spin the gramophone, play piano & train ✨',
    hover: {
      enterCabin: 'Click the glowing cabin to open the door and glide into the 360° Aurora Chalet',
      exitCabin: 'Click the panoramic aurora window to glide seamlessly back outside',
      openLetter: 'Click the crimson wax-sealed envelope to read your letter ✉️',
      fireplace: 'Click the alpine fieldstone fireplace to stoke the cedar flames 🔥',
      stocking: 'Click any knit Christmas stocking to launch 3D confetti & streamers 🎉',
      fox: 'Pet the sleepy Arctic snow fox curled on the sheepskin rug by the fire 🦊',
      telescope: 'Adjust the antique brass telescope to brighten the Northern Lights outside 🔭🌌',
      cat: 'Pet the sleeping ginger tabby cat in the Santa hat 🐱',
      windowSleigh: 'Click the arched window to boost the aurora & summon Santa’s sleigh 🛷🌌',
      miniGlobe: 'Shake the mantel snow globe to stir up a snowy flurry ❄️',
      carousel: 'Spin the vintage wooden carousel music box to play the next track 🎠🎵',
      teddy: 'Give the plush teddy bear a cozy Christmas squeeze 🧸',
      snowman: 'Tap the top-hat plush snowman for a sprinkle of snowflakes ⛄',
      candle: 'Click the brass mantel candlesticks to toggle candlelight 🕯️',
      drum: 'Tap the crimson holiday drum for a festive drummer-boy roll 🥁',
      painting: 'Admire the gilded winter deer oil painting 🖼️',
      bookshelf: 'Brush the walnut bookcase for drifting golden storybook stardust 📚',
      train: 'Click the vintage toy steam train to blow its whistle & puff steam 🚂',
      lamp: 'Click the pleated brass floor lamp to toggle the reading glow 💡',
      cocoa: 'Click the marshmallow hot cocoa & cookies for cozy steam ☕',
      gramophone: 'Click the brass gramophone to play the next song 🎵',
      piano: 'Click the upright piano to play a holiday chord 🎹',
      nutcracker: 'Click the red-and-gold Nutcracker soldier for a march salute 💂',
      clock: 'Click the antique brass mantel clock for Christmas Eve chimes 🕰️',
      gift: 'Click a tartan gift box beneath the tree to unwrap a winter fortune 🎁',
      star: 'Click the Bethlehem Star to unleash a golden starlight wave ✨',
      ornament: 'Click any glass ornament to ring a music-box chime',
      treeSurface: 'Click this branch to hang a glass wish ornament ✨',
    },
    toasts: {
      wishModeHint: 'Tap anywhere on the Christmas tree to hang a glass ornament.',
      wishHung: 'Glass wish ornament hung on the tree.',
      wishMilestone: 'Five wishes hung — the Bethlehem Star shines brighter!',
      fireplaceStoked: '🔥 Cedar logs stoked — bright flames and golden embers dance upward!',
      stockingPopped: '🎉 Festive confetti and metallic ribbons burst from the stocking!',
      catPetted: '🐱 The ginger Santa-hat cat curls closer and purrs softly by the fire.',
      sleighSummoned: '🛷 Jingle bells! Santa’s reindeer sleigh glides across the glowing aurora sky!',
      miniGlobeShaken: '❄️ You shook the mantel snow globe — fresh snow swirls past the window!',
      carouselSwitched: (songName) => `🎠 Carousel music box playing next track: ${songName}`,
      teddyHugged: '🧸 The plush teddy bear sends you a warm, fuzzy Christmas hug!',
      snowmanBooped: '⛄ A playful tap on the snowman scatters crisp winter snowflakes!',
      candlesOn: '🕯️ Warm golden candlelight flickers across the carved mantel.',
      candlesOff: '✨ Taper candles dimmed — letting the firelight & tree glow take center stage.',
      drumPlayed: '🥁 Pa-rum-pum-pum! The little crimson holiday drum beats a cheerful rhythm!',
      paintingAdmired: '🖼️ Soft golden starlight glimmers over the snowy deer woodland.',
      bookshelfRustled: '📚 Golden dust drifts from the mahogany shelves — “May every winter chapter stay warm.”',
      foxPetted: '🦊 The sleepy white Arctic fox tilts its ears and wags its fluffy tail by the warm hearth!',
      telescopeAimed: '🔭 Aiming the brass observatory telescope makes the Northern Lights glow brighter over the peaks!',
      trainBoosted: '🚂 All aboard! The toy steam train whistles and races around the tree!',
      lampOn: '💡 The pleated brass floor lamp casts a cozy amber pool over the bookcase.',
      lampOff: '🕯️ Reading lamp dimmed for pure firelight & starlight ambiance.',
      cocoaSipped: '☕ Steaming marshmallow cocoa and warm gingerbread cookies fill the air.',
      gramophoneSwitched: (songName) => `🎵 Gramophone spinning next record: ${songName}`,
      pianoPlayed: '🎹 Rich Christmas chords resonate warmly across the parlor.',
      nutcrackerSaluted: '💂 The Nutcracker soldier snaps a crisp royal march salute!',
      clockChimed: '🕰️ The antique brass mantel clock tolls warm Christmas Eve bells.',
      linkCopied: 'Personal keepsake link copied — ready to send.',
      skyStarWished: '🌠 A shooting star streaks across the aurora — make a winter wish!',
      moodSwitched: (moodName) => `✨ Winter sky shifted to ${moodName}`,
      stampUnlocked: (title, count, total) => `✦ Stamp collected: ${title} (${count}/${total})`,
      huntHalfMilestone: '🎆 5 stamps collected! Mini aurora fireworks light up the winter sky!',
      huntFinaleUnlocked: '🎆 All 10 stamps collected! Enjoy the Grand Aurora Fireworks & Santa’s Sleigh!',
    },
    hunt: {
      title: 'Winter Keepsake Hunt',
      subtitle: 'Discover 10 cozy secrets across the snow globe and Nordic chalet to ignite the Grand Aurora Fireworks Finale.',
      finaleLocked: 'Collect all 10 stamps to unlock the Grand 3D Aurora Fireworks Show 🎇',
      finaleUnlocked: '🎉 All 10 stamps unlocked! Replay the Grand Aurora Fireworks anytime!',
      replayFireworksBtn: '🎇 Replay Aurora Fireworks',
      stamps: {
        'shake-snow': {
          title: 'Shake the Snow',
          clue: 'Tap Shake Snow or swirl the crystal snow globe',
          doneNote: 'Swirled a flurry of fresh winter snow',
        },
        'sky-wish': {
          title: 'Shooting Star & Sleigh',
          clue: 'Tap the starry outdoor night sky or summon Santa’s sleigh',
          doneNote: 'Wished upon an aurora shooting star',
        },
        'light-tree': {
          title: 'Ignite the Star',
          clue: 'Tap the Bethlehem Star or press Light Tree',
          doneNote: 'Awakened the golden starlight wave',
        },
        'hang-wish': {
          title: 'Hang a Wish Orb',
          clue: 'Toggle Hang Wish and place a glass orb on any branch',
          doneNote: 'Hung a glowing wish orb on the tree',
        },
        'gift-open': {
          title: 'Unwrap a Gift',
          clue: 'Click any wrapped gift box under the tree for a fortune',
          doneNote: 'Unwrapped a winter holiday fortune',
        },
        'enter-cabin': {
          title: 'Step Inside the Chalet',
          clue: 'Click the glowing cabin or tap Step Inside',
          doneNote: 'Glided through the oak door into the chalet',
        },
        'stocking': {
          title: 'Stocking Confetti',
          clue: 'Click a knit Christmas stocking above the fireplace',
          doneNote: 'Burst metallic confetti & streamers',
        },
        'fox': {
          title: 'Pet the Snow Fox',
          clue: 'Pet the sleepy white Arctic fox curled by the hearth',
          doneNote: 'Made the little Arctic fox wag its tail',
        },
        'cozy-hearth': {
          title: 'Hearth & Hot Cocoa',
          clue: 'Stoke the stone fireplace or sip the marshmallow cocoa',
          doneNote: 'Warmed up by crackling fire & hot cocoa',
        },
        'frost-draw': {
          title: 'Frosted Window Art',
          clue: 'Open Frost Draw indoors and sketch on the foggy aurora pane',
          doneNote: 'Sketched a message on the frosted window',
        },
      },
    },
    frost: {
      hint: 'Drag your finger or mouse to wipe frost off the chalet pane & reveal the live aurora ✨',
      refogBtn: 'Fog Again',
      clearBtn: 'Clear Glass',
      backBtn: 'Back to Chalet',
    },
    letter: {
      date: 'December 25',
      salutationDefault: 'Dearest Friend,',
      salutationNamed: (name) => `Dearest ${name},`,
      returnBtn: 'Return to the snow globe',
      personalizeBtn: 'Write one for a friend',
    },
    share: {
      title: 'Send to a Friend',
      subtitle: 'Engrave their name on the 3D brass plaque and seal your own winter note.',
      recipientLabel: 'Recipient name',
      recipientPlaceholder: 'Elena',
      messageLabel: 'Your Christmas note',
      messagePlaceholder: 'Write a warm holiday wish...',
      presetSolstice: 'Quiet Solstice',
      presetHearth: 'By the Hearth',
      presetMiles: 'Across the Miles',
      fromLabel: 'Signed by',
      fromPlaceholder: 'With warmth, Alex',
      openingViewLabel: 'Opening view',
      winterLightLabel: 'Winter light',
      melodyLabel: 'Default song',
      includeOrnamentsNone: 'Keep any glass ornaments hung on the tree',
      includeOrnamentsCount: (n) => `Keep the ${n} glass ornament${n === 1 ? '' : 's'} hung on the tree`,
      copyLinkBtn: 'Copy personal link',
      previewBtn: 'Preview as recipient',
    },
    defaults: {
      to: 'You',
      from: 'With warmth, Always',
      presets: {
        solstice:
          'May this quiet winter night bring you gentle light, warm hands, and every small wonder worth keeping. Whenever the season feels hurried, shake the glass and let the snow fall slow.',
        hearth:
          'Somewhere inside the glass a fire is always burning, the pine boughs are strung with amber light, and a seat by the hearth is kept for you. Wishing you a deeply cozy, luminous Christmas.',
        miles:
          'Even across winter miles, I wanted to send you a little pocket of starlight you can hold in your hands. May your days ahead be bright, unhurried, and full of warmth.',
      },
      giftFortunes: [
        'Wrapped inside: one unhurried winter morning with hot cocoa and nowhere to rush.',
        'A ribbon-tied promise: the brightest days of the coming year are still ahead.',
        'Found beneath the pine boughs: warm wool, crackling cedarwood, and good company.',
        'A tiny golden ember for your pocket, to keep the winter chill away.',
        'Inside this box: an invitation to pause and watch the snow drift past the glass.',
        'Tucked in tissue paper: every kindness from this year, kept bright like starlight.',
        'A crimson-sealed wish: may something wonderfully unexpected find you soon.',
        'A quiet brass bell that rings only for peace, warmth, and gentle beginnings.',
      ],
    },
    webglFallbackTitle: 'Merry Christmas',
    webglFallbackBody:
      'This interactive snow globe needs WebGL to render its 3D winter world. Please open this link in a modern browser with hardware acceleration enabled.',
  },
};

export function detectDefaultLocale(): Locale {
  if (typeof navigator !== 'undefined' && navigator.language) {
    return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
  }
  return 'zh';
}
