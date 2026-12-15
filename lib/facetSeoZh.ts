import type { Facet, Mode } from './facets';
import type { FacetSeoBody } from './facetSeo';
import type { FacetContentLike } from './facetSeoKoRu';
import { mainPrice } from './appPrice';
import { CNY_RATE, cnyFormat } from './price';

// Simplified Chinese facet copy: the zh counterpart of facetSeoKoRu.ts, same
// return shapes. Written for Chinese expats already living in Vietnam, so it
// speaks in 岘港 neighborhoods and dong prices (yuan as the reference), not a
// line-by-line translation of the English.
//
// Building facets return null, as ko/ru do: the generic translated mode copy is
// better than an invented building blurb.

const ZH_TYPE: Record<string, string> = {
  House: '住宅', Apartment: '公寓', Villa: '别墅', Townhouse: '联排住宅',
  Studio: '开间', Land: '土地', Office: '办公室', Retail: '零售商铺',
  Shophouse: '商住楼', Commercial: '商铺',
};

/** A USD price band read the Chinese way: dong in 万/亿, yuan as the reference.
 *  zhRange(500, 1200, 'rent') -> "1300万–3150万越南盾/月（约¥3,350–¥8,040）". */
function zhRange(lo: number, hi: number, mode: Mode): string {
  const forSale = mode === 'sale';
  const vnd = mainPrice(`$${lo} - $${hi}${forSale ? '' : '/month'}`, forSale, 'zh');
  return `${vnd}（约${cnyFormat(lo * CNY_RATE)}–${cnyFormat(hi * CNY_RATE)}）`;
}

export function typeZh(value: string, mode: Mode): FacetSeoBody {
  const rent = mode === 'rent';
  const verb = rent ? '出租' : '出售';
  const act = rent ? '租' : '买';

  if (value === 'House') {
    return {
      h2: `岘港**住宅${verb}**：空间宽敞，私密安静`,
      intro: [
        `在岘港${act}**住宅**，能得到公寓给不了的东西：多间卧室、独立厨房、院子或屋顶露台、停车位，还有离海边不远却很安静的住宅街区。从**海洲**的小型联排住宅，到 **An Thuong** 一带宽敞的家庭住宅，再到**五行山**方向带花园的别墅，选择很多。`,
        rent
          ? `**出租住宅**大多为2–5间卧室、多个卫生间，一般签3个月以上的长租合同，不少房源家具齐全、配有现代化厨房。可以在上方列表中对比户型、区域和月租，看中的房子直接联系中介即可。`
          : `岘港**出售的住宅**有多层联排住宅，也有宽敞的独栋住宅。需要注意的是，外国人一般不能购买带土地的住宅，而是购买符合条件的**公寓**。每套房源的产权条件请向中介确认。`,
      ],
      faqHeading: `岘港${act}住宅常见问题`,
      faq: rent ? [
        { q: '在岘港租一套住宅，每月要多少钱？', a: `2–3间卧室的**住宅**月租通常在**${zhRange(500, 1200, mode)}**之间，具体看区域、面积和离海边的远近。大户型家庭住宅和海景住宅更贵，内陆的联排住宅更便宜。实时价格请看上方列表。` },
        { q: '岘港的出租住宅带家具吗？', a: `很多**出租住宅**家具齐全或半配，带厨房、空调和基本家具；也有房东以更低的月租出租空房。每套房源都标明了配置，签约前请再和中介确认。` },
        { q: '在岘港租住宅，哪些区域比较好？', a: `带孩子的家庭多选美溪海滩附近的 **An Thuong** 和 **My An**；想住市中心可以选**海洲**；想要安静、空间更大，可以考虑**五行山**。各区域的氛围和价位不同，可以在上方对比。` },
      ] : [
        { q: '外国人可以在岘港买住宅吗？', a: `一般不可以。带土地的**住宅**通常只能由越南公民持有；外国人只能在获批项目中购买**公寓**，产权50年，可续期。每套房源的购买资格请向中介确认。` },
        { q: '岘港的住宅大概多少钱？', a: `**住宅**价格差别很大，取决于区域、土地面积、层数和装修情况。实时价格请看上方列表，并按区域对比。` },
      ],
    };
  }

  if (value === 'Apartment') {
    return {
      h2: `岘港**公寓${verb}**：拎包入住，配套齐全`,
      intro: [
        `在岘港${act}**公寓**是安顿下来最省心的方式：大多带家具、不用操心维护，很多楼盘还有泳池、健身房和24小时安保。从小巧的**开间**到3室户型都有，可以选**山茶**和 **My An** 的海景楼、韩江沿岸的楼盘，或者**海洲**和**五行山**的新项目。`,
        rent
          ? `**出租公寓**特别适合在越南工作生活的外国人、远程办公族和夫妻情侣。大多数房源家具齐全、配有现代化厨房，也有适合短住的服务式公寓。可以在上方对比从开间到家庭户型的楼盘和月租。`
          : `**买公寓**是外国人在岘港拥有房产的主要途径。在获批项目中，外国人可以合法持有公寓，产权50年、可续期（每栋楼外国人持有比例不超过30%）。可以筛选“外国人可购买”的房源，对比楼盘、楼层、景观和价格。`,
      ],
      faqHeading: `岘港${act}公寓常见问题`,
      faq: rent ? [
        { q: '岘港的公寓月租多少？', a: `带家具的**开间**或1室**公寓**一般**${zhRange(300, 500, mode)}**起；2–3室根据楼盘和区域，大约在**${zhRange(500, 1200, mode)}**之间。带泳池和健身房的海景楼价格偏高。` },
        { q: '岘港的公寓有泳池和健身房吗？', a: `中高档**公寓**楼盘通常有公共泳池、健身房和24小时安保，费用一般包含在月租或少量物业费里。每个楼盘的配套都在房源中标明。` },
        { q: '外国人可以在岘港租公寓吗？', a: `可以。外国人租房没有限制，和房东或中介签合同即可，临时住宿登记一般由房东去当地公安办理。按月租和长租都很常见。` },
      ] : [
        { q: '外国人可以在岘港买公寓吗？', a: `可以。外国人可以在获批项目中合法购买**公寓**，产权50年、可续期。每栋楼外国人持有的比例最多30%。` },
        { q: '岘港的公寓大概多少钱？', a: `入门级**公寓**约**${zhRange(60000, 120000, mode)}**，中档海景公寓约**${zhRange(150000, 300000, mode)}**，高端顶层复式更贵。楼盘、楼层和景观是决定价格的主要因素。` },
        { q: '在岘港买公寓值得投资吗？', a: `不少外国买家看重租金收益和长期升值而购买**公寓**。回报率取决于楼盘、位置和入手时机，可以在上方按区域和价格对比。` },
      ],
    };
  }

  const t = ZH_TYPE[value] || value;
  return {
    h2: `越南岘港**${t}${verb}**`,
    intro: [
      `在找岘港的**${t}${verb}**房源？这里汇总了岘港各区域的现有房源，从市中心**海洲**到海边的**山茶**和**五行山**都有。可以对比面积、位置和价格，看中的房源直接联系中介。`,
      `**${t}**房源每天都有岘港和会安的本地中介、物业公司新发布，建议常来看看。`,
    ],
    faqHeading: `岘港${t}${verb}常见问题`,
    faq: [
      { q: `岘港${t}${verb}价格是多少？`, a: `**${t}**价格取决于区域、面积和状况。实时价格请看上方列表，并按区域对比。` },
      { q: `外国人可以在岘港${act}${t}吗？`, a: rent
        ? `可以。外国人和房东或中介签合同即可自由**租用**，住宿登记由房东办理。`
        : `在越南，外国人只能购买符合条件的**公寓**，产权50年、可续期。土地和独栋住宅一般只能由越南公民持有，每套房源的购买资格请向中介确认。` },
    ],
  };
}

export function foreignZh(): FacetSeoBody {
  return {
    h2: `岘港**外国人可购买**房源`,
    intro: [
      `以下是外国人可以在**岘港**合法购买的房源。根据越南法律，外国人可以在获批项目中购买**公寓**（每栋楼外国人持有比例不超过30%），取得**产权50年、可续期的房产证**（俗称“粉红本”）。带土地的**住宅**和**土地**只能由越南公民持有。`,
      `这里列出的房源都位于已获准外国人购买的楼盘。可以对比楼盘、楼层、景观和价格；剩余的外国人购买名额和产权证情况，请向中介确认。`,
    ],
    faqHeading: `外国人在岘港买房常见问题`,
    faq: [
      { q: '外国人可以在越南岘港买房吗？', a: `可以。外国人可以在获批项目中合法购买**公寓**，产权50年、可续期。每栋楼外国人持有比例最多30%。` },
      { q: '外国人不能买什么？', a: `外国人一般不能拥有**土地**或带土地的**住宅**，这些只能由越南公民持有。外国人购房仅限符合条件的**公寓**。` },
      { q: '买下的公寓可以出租或转卖吗？', a: `可以。外国业主在产权证条件范围内可以**出租**公寓获得租金收入，也可以转卖。很多人买房就是为了租金收益和升值。` },
    ],
  };
}

/** zh facet body, or null to fall back to the generic translated mode copy. */
export function facetSeoZh(f: Facet, mode: Mode): FacetSeoBody | null {
  if (f.kind === 'type') return typeZh(f.value, mode);
  if (f.kind === 'foreign') return foreignZh();
  return null; // building / district / bedrooms → generic translated copy
}

// ── Facet page H1 / <title> / subtitle / meta description ────────────────────
// Counts use 条 (房源) unless every result is an apartment (套): 土地 never takes 套.
export function facetContentZh(
  f: Facet, mode: Mode, count: number,
  zhType: (v: string) => string, zhDistrict: (v: string) => string,
): FacetContentLike {
  const verb = mode === 'rent' ? '出租' : '出售';
  const daily = '本地中介每天更新。';
  if (f.kind === 'type') {
    const t = zhType(f.value);
    const h1 = `岘港${t}${verb}`;
    return { h1, title: h1,
      subtitle: `岘港和会安共${count}条${t}${verb}房源，${daily}`,
      description: `岘港和会安的${t}${verb}房源，DanangMLS现有${count}条，每天更新。` };
  }
  if (f.kind === 'district') {
    const d = zhDistrict(f.value);
    // Hoi An is its own city, not a district of Da Nang.
    const place = f.value === 'Hoi An' ? d : `岘港${d}`;
    const h1 = `${place}房产${verb}`;
    return { h1, title: h1,
      subtitle: `${d}共${count}条${verb}房源，涵盖住宅、公寓和别墅，每天更新。`,
      description: `${place}的住宅、公寓、别墅${verb}。DanangMLS现有${count}条房源，每天更新。` };
  }
  if (f.kind === 'foreign') {
    const h1 = '岘港外国人可购买房源';
    return { h1, title: h1,
      subtitle: `外国人可在岘港合法购买的房源共${count}条，均为已获准外国人购买楼盘中的公寓，每天更新。`,
      description: `外国人可以购买的岘港公寓，DanangMLS现有${count}条房源，每天更新。` };
  }
  if (f.kind === 'building') {
    const h1 = `${f.value}：岘港公寓${verb}`;
    return { h1, title: h1,
      subtitle: `岘港${f.value}共${count}套公寓${verb}，${daily}`,
      description: `岘港${f.value}：${count}套公寓${verb}，附照片、面积、卧室数和价格，每天更新。` };
  }
  if (f.value === 'studio') {
    const h1 = `岘港开间公寓${verb}`;
    return { h1, title: h1,
      subtitle: `岘港和会安共${count}套开间公寓${verb}，家具齐全，靠近海滩和市中心，每天更新。`,
      description: `岘港和会安的开间公寓${verb}房源${count}套，照片、价格和位置每天更新。` };
  }
  const h1 = `岘港${f.value}室房源${verb}`;
  return { h1, title: h1,
    subtitle: `岘港和会安共${count}条${f.value}室${verb}房源，${daily}`,
    description: `岘港和会安的${f.value}室${verb}房源，DanangMLS现有${count}条，每天更新。` };
}
