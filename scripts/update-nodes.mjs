// 抓取上游节点源并统一节点命名：{地区} {序号} · {场景} · {提供商}
// 用法：node scripts/update-nodes.mjs [输出目录]
import fs from 'node:fs/promises';
import path from 'node:path';

const SOURCES = {
  zhuhaiuk: {
    url: 'https://raw.githubusercontent.com/zhuhaiuk/free-nodes/main/clash_config.yaml',
    scenario: '数据传输',
  },
  ermaozi: {
    url: 'https://raw.githubusercontent.com/ermaozi/get_subscribe/main/subscribe/clash.yml',
    scenario: '观影',
  },
  nomorewalls: {
    url: 'https://raw.githubusercontent.com/peasoft/NoMoreWalls/master/list.yml',
    scenario: '网站',
  },
  // 补充源：免费源里加拿大/菲律宾节点很稀少，只抽取这两个地区，避免 1800+ 节点拖慢测速
  anaer: {
    url: 'https://raw.githubusercontent.com/anaer/Sub/main/clash.yaml',
    scenario: '综合',
    regions: ['加拿大', '菲律宾'],
  },
};

// ISO 3166-1 alpha-2 -> 中文地区名（短名）
const CODE_CN = {
  JP: '日本', US: '美国', HK: '香港', TW: '台湾', SG: '新加坡', KR: '韩国',
  DE: '德国', NL: '荷兰', GB: '英国', UK: '英国', FR: '法国', CH: '瑞士',
  CA: '加拿大', AU: '澳大利亚', IN: '印度', ID: '印尼', TH: '泰国', TR: '土耳其',
  BR: '巴西', AR: '阿根廷', RU: '俄罗斯', IT: '意大利', ES: '西班牙', SE: '瑞典',
  FI: '芬兰', PL: '波兰', AT: '奥地利', BE: '比利时', MY: '马来西亚', VN: '越南',
  PH: '菲律宾', UA: '乌克兰', IL: '以色列', AE: '阿联酋', MX: '墨西哥', CL: '智利',
  ZA: '南非', NO: '挪威', DK: '丹麦', CZ: '捷克', HU: '匈牙利', RO: '罗马尼亚',
  IE: '爱尔兰', PT: '葡萄牙', GR: '希腊', EG: '埃及', KZ: '哈萨克斯坦', MN: '蒙古',
  MO: '澳门', KH: '柬埔寨', MM: '缅甸', LA: '老挝', NP: '尼泊尔', PK: '巴基斯坦',
  LK: '斯里兰卡', BD: '孟加拉', NG: '尼日利亚', KE: '肯尼亚', MA: '摩洛哥', SA: '沙特',
  QA: '卡塔尔', KW: '科威特', BH: '巴林', OM: '阿曼', JO: '约旦', LB: '黎巴嫩',
  CY: '塞浦路斯', GE: '格鲁吉亚', AM: '亚美尼亚', AZ: '阿塞拜疆', MD: '摩尔多瓦',
  BY: '白俄罗斯', LV: '拉脱维亚', LT: '立陶宛', EE: '爱沙尼亚', SK: '斯洛伐克',
  SI: '斯洛文尼亚', HR: '克罗地亚', RS: '塞尔维亚', BG: '保加利亚', AL: '阿尔巴尼亚',
  MK: '北马其顿', BA: '波黑', ME: '黑山', LU: '卢森堡', MT: '马耳他', IS: '冰岛',
  NZ: '新西兰', PA: '巴拿马', CR: '哥斯达黎加', PR: '波多黎各', HN: '洪都拉斯',
  GT: '危地马拉', EC: '厄瓜多尔', PE: '秘鲁', CO: '哥伦比亚', VE: '委内瑞拉',
  UY: '乌拉圭', PY: '巴拉圭', BO: '玻利维亚', DO: '多米尼加', CU: '古巴',
  TN: '突尼斯', DZ: '阿尔及利亚', ET: '埃塞俄比亚', GH: '加纳', TZ: '坦桑尼亚',
  UG: '乌干达', ZW: '津巴布韦', MZ: '莫桑比克', AO: '安哥拉', CM: '喀麦隆',
  SN: '塞内加尔', CI: '科特迪瓦', LY: '利比亚', SD: '苏丹', IQ: '伊拉克',
  IR: '伊朗', SY: '叙利亚', YE: '也门', AF: '阿富汗', UZ: '乌兹别克斯坦',
  TM: '土库曼斯坦', KG: '吉尔吉斯斯坦', TJ: '塔吉克斯坦', MV: '马尔代夫',
  BN: '文莱', TL: '东帝汶', PG: '巴布亚新几内亚', FJ: '斐济', GU: '关岛',
  XK: '科索沃', IM: '马恩岛', JE: '泽西岛', GG: '根西岛', LI: '列支敦士登',
  MC: '摩纳哥', AD: '安道尔', SM: '圣马力诺', VA: '梵蒂冈', FO: '法罗群岛',
  GL: '格陵兰', GI: '直布罗陀', CW: '库拉索', AW: '阿鲁巴', KY: '开曼群岛',
};

// 中文关键词 -> 地区（按匹配顺序）
const HAN_KEYWORDS = [
  ['日本', ['日本', '东京', '東京', '大阪', '埼玉', '名古屋', '福冈']],
  ['美国', ['美国', '洛杉', '圣何塞', '西雅图', '纽约', '达拉斯', '芝加哥', '硅谷', '凤凰城', '亚特兰大', '迈阿密', '华盛顿', '波特兰', '堪萨斯']],
  ['香港', ['香港']],
  ['台湾', ['台湾', '台灣', '台北', '台中', '高雄', '新北']],
  ['新加坡', ['新加坡', '狮城']],
  ['韩国', ['韩国', '韓國', '首尔', '首爾', '春川']],
  ['德国', ['德国', '德國', '法兰克福', '柏林', '慕尼黑']],
  ['荷兰', ['荷兰', '荷蘭', '阿姆斯特丹']],
  ['英国', ['英国', '英國', '伦敦', '倫敦', '曼彻斯特']],
  ['法国', ['法国', '法國', '巴黎', '马赛']],
  ['瑞士', ['瑞士', '苏黎世']],
  ['加拿大', ['加拿大', '多伦多', '温哥华', '蒙特利尔']],
  ['澳大利亚', ['澳大利亚', '澳洲', '悉尼', '墨尔本']],
  ['印度', ['印度', '孟买', '班加罗尔']],
  ['印尼', ['印尼', '印度尼西亚', '雅加达']],
  ['泰国', ['泰国', '泰國', '曼谷']],
  ['土耳其', ['土耳其', '伊斯坦布尔']],
  ['巴西', ['巴西', '圣保罗']],
  ['阿根廷', ['阿根廷']],
  ['俄罗斯', ['俄罗斯', '莫斯科']],
  ['意大利', ['意大利', '米兰']],
  ['西班牙', ['西班牙', '马德里']],
  ['瑞典', ['瑞典', '斯德哥尔摩']],
  ['芬兰', ['芬兰', '赫尔辛基']],
  ['波兰', ['波兰', '华沙']],
  ['奥地利', ['奥地利', '维也纳']],
  ['比利时', ['比利时', '布鲁塞尔']],
  ['马来西亚', ['马来西亚', '马来', '吉隆坡']],
  ['越南', ['越南', '胡志明']],
  ['菲律宾', ['菲律宾', '马尼拉']],
  ['乌克兰', ['乌克兰']],
  ['以色列', ['以色列']],
  ['阿联酋', ['阿联酋', '迪拜']],
  ['墨西哥', ['墨西哥']],
  ['智利', ['智利']],
  ['南非', ['南非']],
  ['挪威', ['挪威']],
  ['丹麦', ['丹麦']],
  ['捷克', ['捷克']],
  ['匈牙利', ['匈牙利']],
  ['罗马尼亚', ['罗马尼亚']],
  ['爱尔兰', ['爱尔兰']],
  ['葡萄牙', ['葡萄牙']],
  ['希腊', ['希腊']],
  ['埃及', ['埃及']],
  ['澳门', ['澳门', '澳門']],
  ['柬埔寨', ['柬埔寨']],
  ['缅甸', ['缅甸']],
  ['老挝', ['老挝']],
  ['尼泊尔', ['尼泊尔']],
  ['巴基斯坦', ['巴基斯坦']],
  ['斯里兰卡', ['斯里兰卡']],
  ['孟加拉', ['孟加拉']],
  ['尼日利亚', ['尼日利亚']],
  ['肯尼亚', ['肯尼亚']],
  ['摩洛哥', ['摩洛哥']],
  ['沙特', ['沙特']],
  ['卡塔尔', ['卡塔尔']],
  ['新西兰', ['新西兰']],
];

// 无旗帜时按文本中的 2 位国家码兜底（带边界，避免误匹配普通英文单词）
const CODE_RE = new RegExp(
  '(?:^|[^A-Za-z])(' + Object.keys(CODE_CN).filter((c) => c !== 'UK').join('|') + ')(?:[^A-Za-z]|$)',
  'i'
);

function flagToCode(name) {
  const cps = Array.from(name).map((ch) => ch.codePointAt(0));
  for (let i = 0; i < cps.length - 1; i++) {
    const a = cps[i];
    const b = cps[i + 1];
    if (a >= 0x1f1e6 && a <= 0x1f1ff && b >= 0x1f1e6 && b <= 0x1f1ff) {
      return String.fromCharCode(65 + (a - 0x1f1e6)) + String.fromCharCode(65 + (b - 0x1f1e6));
    }
  }
  return null;
}

function detectRegion(name) {
  // 1) 国旗 emoji 编码的国家码最可靠
  const flagCode = flagToCode(name);
  if (flagCode && CODE_CN[flagCode]) return CODE_CN[flagCode];

  // 2) 中文关键词
  for (const [cn, words] of HAN_KEYWORDS) {
    if (words.some((w) => name.includes(w))) return cn;
  }

  // 3) 文本中的国家码（如 JP-1625、US_speednode）
  const m = name.match(CODE_RE);
  if (m) {
    const code = m[1].toUpperCase();
    if (CODE_CN[code]) return CODE_CN[code];
  }

  // 4) 常见英文城市/地区名
  const lower = name.toLowerCase();
  const CITY_MAP = [
    ['日本', ['japan', 'tokyo', 'osaka', 'jp']],
    ['美国', ['united states', 'usa', 'los angeles', 'san jose', 'seattle', 'new york', 'dallas', 'chicago', 'us']],
    ['香港', ['hong kong', 'hongkong', 'hk']],
    ['台湾', ['taiwan', 'taipei', 'tw']],
    ['新加坡', ['singapore', 'sg']],
    ['韩国', ['korea', 'seoul', 'kr']],
    ['德国', ['germany', 'frankfurt', 'de']],
    ['荷兰', ['netherlands', 'amsterdam', 'nl']],
    ['英国', ['united kingdom', 'london', 'uk', 'gb']],
    ['法国', ['france', 'paris', 'fr']],
    ['加拿大', ['canada', 'toronto', 'ca']],
    ['澳大利亚', ['australia', 'sydney', 'au']],
  ];
  for (const [cn, words] of CITY_MAP) {
    if (words.some((w) => new RegExp('(?:^|[^a-z])' + w.replace(/ /g, '\\s+') + '(?:[^a-z]|$)').test(lower))) return cn;
  }
  return '其他';
}

async function fetchText(url) {
  const candidates = [url, 'https://gh-proxy.com/' + url, 'https://ghfast.top/' + url];
  let lastErr;
  for (const u of candidates) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(u, { signal: AbortSignal.timeout(30000) });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const text = await res.text();
        if (!/^proxies:/m.test(text)) throw new Error('返回内容不含 proxies');
        return text;
      } catch (e) {
        lastErr = e;
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
  }
  throw new Error(`拉取失败 ${url}: ${lastErr && lastErr.message}`);
}

function unquote(v) {
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) return v.slice(1, -1);
  return v;
}

function yamlScalar(v) {
  // 新名称只含中文/字母/数字/空格/·，纯标量安全
  return /^[\p{L}\p{N} ·._-]+$/u.test(v) ? v : "'" + v.replace(/'/g, "''") + "'";
}

// 解析 provider YAML 的 proxies 段，返回 [{ lines: string[], nameIndex: number, name: string }]
function parseProxyEntries(text) {
  const lines = text.split(/\r?\n/);
  let start = lines.findIndex((l) => /^proxies:\s*$/.test(l));
  if (start < 0) throw new Error('找不到 proxies 段');
  const entries = [];
  let cur = null;
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i];
    if (/^[A-Za-z][A-Za-z0-9_-]*:/.test(l)) break; // 下一个顶级键
    if (/^-\s/.test(l)) {
      if (cur) entries.push(cur);
      cur = { lines: [l], nameIndex: -1, name: '' };
      const m = l.match(/^-\s+name:\s*(.+?)\s*$/);
      if (m) { cur.nameIndex = 0; cur.name = unquote(m[1]); }
      continue;
    }
    if (!cur) continue;
    cur.lines.push(l);
    if (cur.nameIndex < 0) {
      const m = l.match(/^(\s+)name:\s*(.+?)\s*$/);
      if (m) { cur.nameIndex = cur.lines.length - 1; cur.name = unquote(m[2]); }
    }
  }
  if (cur) entries.push(cur);
  return entries.filter((e) => e.name);
}

function renameEntry(entry, newName) {
  const idx = entry.nameIndex;
  const oldLine = entry.lines[idx];
  const m = oldLine.match(/^(\s*(?:-\s+)?name:\s*).*$/);
  if (!m) return;
  entry.lines[idx] = m[1] + yamlScalar(newName);
}

// 过滤会导致 mihomo 内核加载失败的节点（例如上游新协议字段当前内核不支持）
function isValidEntry(entry) {
  for (const l of entry.lines) {
    const m = l.match(/^\s*encryption:\s*(\S+)\s*$/);
    if (m && m[1].toLowerCase() !== 'none') return false;
  }
  return true;
}

function normalizeProvider(text, provider, scenario, regions) {
  const all = parseProxyEntries(text);
  if (!all.length) throw new Error('未解析到任何节点');
  let entries = all.filter(isValidEntry);
  if (Array.isArray(regions) && regions.length) {
    entries = entries.filter((e) => regions.includes(detectRegion(e.name)));
  }
  const counters = new Map();
  for (const e of entries) {
    const region = detectRegion(e.name);
    const n = (counters.get(region) || 0) + 1;
    counters.set(region, n);
    const seq = String(n).padStart(2, '0');
    const newName = `${region} ${seq} · ${scenario} · ${provider}`;
    renameEntry(e, newName);
  }
  const out = ['proxies:'];
  for (const e of entries) out.push(...e.lines);
  return { text: out.join('\n') + '\n', kept: entries.length, dropped: all.length - entries.length };
}

async function main() {
  const outDir = path.resolve(process.argv[2] || 'dist');
  await fs.mkdir(outDir, { recursive: true });
  for (const [provider, cfg] of Object.entries(SOURCES)) {
    const text = await fetchText(cfg.url);
    const { text: normalized, kept, dropped } = normalizeProvider(text, provider, cfg.scenario, cfg.regions);
    await fs.writeFile(path.join(outDir, `${provider}.yaml`), normalized, 'utf8');
    console.log(`${provider}: ${kept} nodes (dropped ${dropped}) -> ${path.join(outDir, provider + '.yaml')}`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
