import type { AgentCopy } from './agentCopy';

/** Simplified Chinese copy for the agent directory and profile pages, written for Chinese
 *  expats already living in Vietnam. District names follow the zh glossary (海洲, 山茶,
 *  五行山, 锦丽 …). Contact stays WhatsApp/Zalo; no WeChat. */
export const AGENT_COPY_ZH: AgentCopy = {
  directoryTitle: '岘港房产中介',
  directoryIntro:
    '以下中介都在 DanangMLS 上发布岘港和会安的房源，从五行山、山茶的海景公寓，到海洲、锦丽的家庭住宅都有。点开中介主页，就能看到他们目前在售、在租的全部房源。',
  directorySections: [
    {
      h: '在岘港如何挑选房产中介',
      p: '在岘港，最合适的**房产中介**，是每周都在做你要找的房型、熟悉你看中片区的人。先看中介主页：手上有多少*在线房源*、主页是否带**已认证**标识、房源的价位和区域是否符合你的需求。一个在五行山、山茶、海洲、锦丽都有十几条在线房源的中介，通常比只有一两套房源的“万金油”更懂行情。',
      bullets: [
        '**在线房源：**房源多且更新及时，说明中介正在积极跑市场。',
        '**已认证标识：**DanangMLS 已核实该中介的房源真实存在。',
        '**擅长方向：**有的中介主做租房，有的主做买房，先确认是否对口。',
        '**沟通语言：**多数中介以越南语为主，发消息时尽量简短清楚，必要时可借助翻译工具。',
      ],
    },
    {
      h: '外国人在岘港租房、买房须知',
      p: '外国人在岘港可以按标准租约租房，看房、谈租约条款、和房东沟通，一般都先找*中介*。买房则受更多监管：外国人通常只能在获批的商品房项目中购买公寓或住宅，并且是有年限的产权，不能直接拥有土地；相关规定也会调整，交定金前请务必找专业律师确认细节。本地中介可以帮你讲清流程，但不能代替法律意见。',
    },
    {
      h: 'DanangMLS 中介的服务区域',
      p: 'DanangMLS 上的中介发布岘港的住宅、公寓和别墅出租、出售房源，主要集中在五行山、山茶、海洲和锦丽等区域。点开上方任一主页，查看该中介当前的房源，再直接联系预约看房。',
    },
  ],
  faqHeading: '岘港房产中介常见问题',
  faq: [
    {
      q: '在岘港怎样找到靠谱的房产中介？',
      a: '先浏览 DanangMLS 上的中介主页，比较每位中介的在线房源数量、是否**已认证**，以及房源是否符合你的预算和区域。同时联系两三位中介，看谁回复更快、说得更清楚。',
    },
    {
      q: '外国人可以在越南买房吗？',
      a: '外国人通常可以在获批的商品房项目中购买公寓和住宅，产权有年限，且单个项目中可购买的套数有上限；外国人不能直接拥有土地。政策会有变化，决定之前请先向律师确认最新规定。',
    },
    {
      q: '“已认证”标识是什么意思？',
      a: '表示 DanangMLS 已核实该中介的房源真实有效。这是个好信号，但在付任何款项之前，仍建议你亲自到现场看房。',
    },
    {
      q: '房产中介怎么收费？',
      a: '收费标准因中介和交易而异，需要和中介直接商定。建议事先问清楚中介费是由房东或卖家承担，还是由你承担。',
    },
    {
      q: '我是中介，怎样在 DanangMLS 上发布房源？',
      a: '点击下方按钮免费创建中介主页。主页上线后，你的房源会展示给用英语、越南语、韩语、俄语和中文搜索的租客和买家。',
    },
  ],
  emptyState: '暂时还没有中介主页。',
  createFirst: '创建第一个中介主页',
  ctaHeading: '你是岘港的房产中介吗？',
  ctaBody:
    '免费创建中介主页，把你的房源展示给在 DanangMLS 上用英语、越南语、韩语、俄语和中文找房的租客和买家。',
  ctaButton: '创建中介主页',
  roleLabel: '房产经纪人',
  independent: '独立经纪人',
  verified: '已认证',
  verifiedTooltip: 'DanangMLS 已核实该中介的房源',
  joined: '加入时间',
  enquire: '咨询这些房源',
  browseRentals: '查看全部出租房源',
  breadcrumbHome: '首页',
  breadcrumbAgents: '中介',
  notFound: '找不到该中介',
  listingCount: n => (n > 0 ? `在线房源 ${n} 条` : '暂无在线房源'),
  propertiesBy: name => `${name} 发布的房源`,
  noListingsFrom: name => `${name} 的房源`,
  forRentHeading: n => `出租（${n}）`,
  forSaleHeading: n => `出售（${n}）`,
  noneRightNow: name => `${name} 目前在 DanangMLS 上暂无在线房源。`,
  browseForRent: '浏览出租房源',
  browseForSale: '浏览出售房源',
};
