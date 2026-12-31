/** Address matching for the 3D map's search. A property page is found only by its FULL house number and street,
 *  never by part of one: agents keep addresses from other agents, so nobody may browse or guess their way to a list. */
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

/** "28 Đường Nguyễn Quang Diêu, Hoa Xuan" -> "28 nguyen quang dieu"; null without a house number and a street. */
export function houseAndStreet(q: string): string | null {
  const t = plain(q.split(',')[0]).replace(/[^a-z0-9/]+/g, ' ').replace(/^\s*so\s+(?=\S*\d)/, '').trim();
  const m = t.match(/^((?:lo\s+)?[a-z]{0,2}\d+[a-z]?(?:\/\d+[a-z]?)*)\s+(?:(?:duong|d)\s+)?(\S.*)$/);
  if (!m) return null;
  const street = m[2].replace(/\s+(?:street|st|road|rd)$/, '').replace(/\s+/g, ' ').trim();
  return street.length >= 3 ? `${m[1]} ${street}` : null;
}

export const sameAddress = (query: string, address: string): boolean => {
  const a = houseAndStreet(query);
  return a !== null && a === houseAndStreet(address);
};
