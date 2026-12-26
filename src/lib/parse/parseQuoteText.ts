import { addDays, weekday } from '../deal/date.ts';

export type ParsedLine = { name: string; quantity: number; unitPrice: number | null };
export type ParsedQuote = {
  customerName: string;
  phone: string;
  workDate: string | null;
  workTime: string | null;
  vagueTime: string | null; // 오전·오후를 말하지 않은 시간
  address: string;
  title: string;
  lines: ParsedLine[];
  hasQuantity: boolean;
  amount: number | null;
};

const ONES: Record<string, number> = { 아홉: 9, 여덟: 8, 일곱: 7, 여섯: 6, 다섯: 5, 네: 4, 세: 3, 두: 2, 한: 1 };
const TENS: Record<string, number> = { 열: 10, 스물: 20, 서른: 30, 마흔: 40, 쉰: 50 };
const NATIVE: Record<string, number> = { 스무: 20, ...ONES };
for (const [ten, n] of Object.entries(TENS)) {
  NATIVE[ten] = n;
  for (const [one, m] of Object.entries(ONES)) NATIVE[ten + one] = n + m;
}
// 긴 말부터 찾아야 '열세'를 '세'로 읽지 않는다.
const COUNT = `\\d{1,4}\\.\\d(?!\\d)|\\d{1,3}(?:,\\d{3})+|\\d{1,5}|${Object.keys(NATIVE).sort((a, b) => b.length - a.length).join('|')}`;
const SINO: Record<string, number> = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
const JOBS =
  '청소|수리|설치|교체|점검|시공|제작|촬영|디자인|편집|보수|도배|이사|철거|세척|번역|공사|재시공|레슨|강의|배관|방역|인쇄|케이터링|과외';
const UNITS = '대|개|장|건|회|평|곳|명|벌|세트|시간';
const PER_UNIT = `(?:${UNITS}|인)당|한\\s?대에|한\\s?개에|단가|(?<![가-힣])각각?`;
const NOT_NAMES = new Set(['고객', '사장', '손님', '선생', '담당', '우리', '어머', '아버', '그', '저희']);

const count = (text: string) => NATIVE[text] ?? Number(text.replace(/,/g, ''));

/** '16만 5천', '160,000', '십육만', '1.5만' → 숫자. 읽을 수 없으면 null */
export function parseAmount(text: string): number | null {
  const value = text.replace(/[\s,]/g, '');
  if (!value) return null;
  if (/^\d+$/.test(value)) return Number(value);
  let total = 0;
  let section = 0;
  let number: number | null = null;
  for (const token of value.match(/\d+(?:\.\d+)?|./g) ?? []) {
    if (/^\d/.test(token)) number = Number(token);
    else if (token in SINO) number = SINO[token];
    else if (token === '십' || token === '백' || token === '천') {
      section += (number ?? 1) * { 십: 10, 백: 100, 천: 1000 }[token];
      number = null;
    } else if (token === '만' || token === '억') {
      total += (section + (number ?? 0) || 1) * (token === '만' ? 10_000 : 100_000_000);
      section = 0;
      number = null;
    } else return null;
  }
  const result = Math.round(total + section + (number ?? 0));
  return result > 0 && Number.isSafeInteger(result) ? result : null;
}

/**
 * AI 정리 서버가 붙기 전까지 쓰는 간단한 규칙. 말하지 않았거나 확실하지 않은 칸은 비운다.
 * 서버가 나오면 이 함수를 부르는 곳만 API 호출로 바꾼다.
 */
export function parseQuoteText(source: string, today: string): ParsedQuote {
  let text = ` ${source.replace(/["“”]/g, ' ').replace(/(?<![\d만천백십억원]\s?)~|~(?!\s*[\d일이삼사오육칠팔구십백천])/g, ' ').replace(/[ \t]+/g, ' ')} `;
  // 찾은 부분은 '|'로 바꿔 다음 규칙이 다시 읽지 않게 한다.
  const take = <T>(pattern: RegExp, read: (m: RegExpExecArray) => T | null): T | null => {
    const match = pattern.exec(text);
    if (!match) return null;
    const found = read(match);
    if (found !== null) text = `${text.slice(0, match.index)} | ${text.slice(match.index + match[0].length)}`;
    return found;
  };

  const phone =
    take(/(?:연락처|전화번호|전화|번호)?[는은:]?\s*(01[016789])[-.\s]?(\d{3,4})[-.\s]?(\d{4})/, (m) => `${m[1]}-${m[2]}-${m[3]}`) ??
    '';

  const workDate =
    take(/(\d{1,2})\s*월\s*(\d{1,2})\s*일(?:에)?/, (m) => nextDate(Number(m[1]), Number(m[2]), today)) ??
    take(/(?:^|[\s|])(\d{1,2})\/(\d{1,2})(?=[\s|,(])/, (m) => nextDate(Number(m[1]), Number(m[2]), today)) ??
    take(/(다음\s?주|이번\s?주)?\s*([월화수목금토일])요일(?:에)?/, (m) => weekdayDate(m[2], m[1]?.startsWith('다음') ?? false, today)) ??
    take(/(글피|모레|내일|오늘)/, (m) => addDays(today, { 오늘: 0, 내일: 1, 모레: 2, 글피: 3 }[m[1] as '오늘']));

  let vagueTime: string | null = null;
  const spokenTime = take(
    new RegExp(`(오전|오후|아침|점심|저녁|밤|새벽)?\\s*(${COUNT})\\s*시(?!간|공|작|설)\\s*(?:(반)|(\\d{1,2})\\s*분)?\\s*(?:쯤|경|정도)?(?:에(?![가-힣]))?`),
    (m) => {
      let hour = count(m[2]);
      if (hour > 24) return null;
      const evening = ['오후', '저녁', '밤', '점심'].includes(m[1]);
      const minute = m[3] ? 30 : Number(m[4] ?? 0);
      if (minute > 59) return null;
      // 오전인지 오후인지 말하지 않으면 정하지 않고 사장님이 고르게 한다(4-a). 0시와 13시부터는 말하지 않아도 분명하다.
      if (!m[1] && hour >= 1 && hour <= 12) {
        vagueTime = `${hour}:${String(minute).padStart(2, '0')}`;
        return '';
      }
      if (hour < 12 && evening) hour += 12;
      if (hour === 12 && ['오전', '새벽'].includes(m[1])) hour = 0;
      return hour < 24 ? `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}` : null;
    },
  );
  const workTime = spokenTime || null;

  const customerName =
    take(/(?:^|[\s,|[\]])([가-힣]{2,4}?)\s*(?:고객님|고객|사장님|선생님|님|씨)(?:이|은|의)?\s*(?:댁|집|네)?(?:에서|에|이)?(?=[\s,.|])/, (m) =>
      NOT_NAMES.has(m[1]) ? null : m[1],
    ) ??
    take(/\[(?:카카오톡|문자|카톡)\]\s*([가-힣]{2,4})(?=\s)/, (m) => m[1]) ??
    '';

  const address =
    take(/주소(?:는|:)?\s*([^\n|]+?)(?:입니다|이에요|예요|이고|이요)?(?=[.\n|]|\s{2}|\s*$)/, (m) => m[1].trim() || null) ??
    take(
      /(?:^|[\s,|])((?:[가-힣○]+(?:시|도|구|군|읍|면|동|로|길)?\s+){0,4}(?:[가-힣○]+(?:로|길|동)\s*\d[\d-]*(?:번지)?|\d+동\s*\d+호)(?:,?\s*(?:[가-힣○]+\s*)?\d+(?:동|층|호)(?:\s*\d+호)?)*)(?:에서|에|입니다|이고)?/,
      (m) => m[1].trim(),
    ) ??
    // 동·호수를 말하지 않은 건물 이름
    take(/(?:^|[\s,|])((?:(?!저희|우리|안녕)[가-힣]+\s+)?[가-힣○]{2,}(?:아파트|빌라|빌딩|오피스텔))(?:에서|에)?(?=[\s,.|])/, (m) => m[1].trim()) ??
    '';

  // 날짜를 먼저 뺀 다음에 읽는다. '28일 20만원'의 '일', '손잡이 2만원'의 '이'는 숫자로도 읽힌다.
  const AMOUNT = '((?:\\d[\\d,.]*|[일이삼사오육칠팔구십백천만억])(?!\\s+\\d)(?:[\\d,.\\s]|[일이삼사오육칠팔구십백천만억])*)';
  // '10만~15만원', '16만원에서 17만원'은 어느 쪽인지 모르므로 금액을 비운다.
  text = text
    .replace(new RegExp(`${AMOUNT}\\s*원?\\s*(?:~|(?<=[만천백억원])\\s*(?:에서|부터))\\s*${AMOUNT}\\s*원(?:\\s*(?:사이|정도|까지))?`, 'g'), ' | ')
    .replace(/~/g, ' ');
  const WON = `(${PER_UNIT})?\\s*${AMOUNT}\\s*원(\\s?씩)?(?:이요|이에요|입니다|이고|으로|에)?`;
  const priced = splitByAmount(text, new RegExp(WON, 'g'));
  let perUnit = false;
  const readAmount = (m: RegExpExecArray) => {
    const value = parseAmount(m[2]);
    if (value !== null) perUnit = Boolean(m[1] || m[3]);
    return value;
  };
  const found =
    take(new RegExp(WON), readAmount) ?? take(new RegExp(`(${PER_UNIT})?\\s*(\\d[\\d,.]*\\s*만(?:\\s*\\d\\s*천)?)(\\s?씩)?(?=[\\s|.,에으이])`), readAmount);

  // 할인을 말하면서 금액이 여럿이면 어느 쪽이 받을 돈인지 모르므로 비운다.
  const amount = /할인|깎/.test(text) && new RegExp(WON).test(text) ? null : found;

  const quantities: { noun: string; quantity: number; unit: string }[] = [];
  text = text.replace(
    new RegExp(`([가-힣A-Za-z]+)?\\s*(${COUNT})\\s*(${UNITS})(?:하고|이랑|랑|예요|이에요|입니다|을|를|만)?(?=[\\s,.|])`, 'g'),
    (_, noun: string | undefined, amountText: string, unit: string) => {
      quantities.push({ noun: noun ?? '', quantity: count(amountText), unit });
      return ` ${noun ?? ''} `;
    },
  );

  if (priced.length > 1)
    return {
      customerName,
      phone,
      workDate,
      workTime,
      vagueTime,
      address,
      title: `${priced[0].name} 외 ${priced.length - 1}건`.trim(),
      lines: priced,
      hasQuantity: quantities.length > 0,
      amount: priced.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0),
    };

  const job = new RegExp(`((?:[가-힣A-Za-z]+\\s+){0,2}[가-힣A-Za-z]*(?:${JOBS}))`).exec(text)?.[1] ?? '';
  const work = job
    .split(/\s+/)
    .filter((word) => word && !/(?:고객|님|댁|에서|까지|부터|안녕하세요|사장|가능|좀|혹시|저희|이번|합니다)$/.test(word))
    .join(' ');

  const many = quantities.length > 1;
  const total = quantities.reduce((n, item) => n + item.quantity, 0) || 1;
  const unitPrice = amount === null ? null : perUnit ? amount : amount % total === 0 ? amount / total : null;
  const lines: ParsedLine[] = many
    ? quantities.map((item) => ({ name: [work, item.noun && `(${item.noun})`].filter(Boolean).join(' '), quantity: item.quantity, unitPrice }))
    : unitPrice === null && amount !== null
      ? [{ name: work, quantity: 1, unitPrice: amount }]
      : work || amount !== null || quantities.length
        ? [{ name: work, quantity: total, unitPrice }]
        : [];

  return {
    customerName,
    phone,
    workDate,
    workTime,
    vagueTime,
    address,
    title: work && total > 1 ? `${work} ${total}${quantities[0].unit}` : work,
    lines,
    hasQuantity: quantities.length > 0,
    amount: amount === null ? null : perUnit ? amount * total : amount,
  };
}

/** '도배 20만원이랑 장판 30만원' → 금액마다 한 줄. 할인·계약금처럼 품목이 아닌 금액이 섞이면 나누지 않는다. */
function splitByAmount(text: string, won: RegExp): { name: string; quantity: number; unitPrice: number }[] {
  if (/할인|깎|빼|계약금|선금|선불|잔금/.test(text)) return [];
  const lines: { name: string; quantity: number; unitPrice: number }[] = [];
  let from = 0;
  for (const m of text.matchAll(won)) {
    const value = parseAmount(m[2]);
    const before = text.slice(from, m.index).split(/[|.\n]|,(?!\d{3})/).filter((part) => part.trim()).pop() ?? '';
    from = m.index + m[0].length;
    if (value === null || /(?:총|합계|합쳐서|합해서|전부|모두|다 해서)\s*$/.test(before)) continue;
    let quantity = 1;
    const name = before
      .replace(new RegExp(`(?:^|\\s)(${COUNT})\\s*(?:${UNITS})(?=\\s|$)`), (_, n: string) => {
        quantity = count(n);
        return ' ';
      })
      .replace(/^\s*(?:이랑|랑|하고|이고|그리고|또|에|은|는)(?=\s)/, '')
      .replace(/\s+/g, ' ')
      .replace(/(?:은|는)?\s*$/, '')
      .trim();
    // 여러 개를 한 금액으로 말했으면 나누어떨어질 때만 단가로 바꾼다.
    if (m[1] || m[3]) lines.push({ name, quantity, unitPrice: value });
    else if (value % quantity === 0) lines.push({ name, quantity, unitPrice: value / quantity });
    else lines.push({ name, quantity: 1, unitPrice: value });
  }
  return lines;
}

function nextDate(month: number, day: number, today: string): string | null {
  const year = Number(today.slice(0, 4));
  const make = (y: number) => {
    const iso = `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const ms = Date.parse(`${iso}T00:00:00Z`);
    return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === iso ? iso : null;
  };
  const date = make(year);
  // 두 달 넘게 지난 날짜는 내년으로 본다(12월에 말한 '1월 5일').
  return date && date < addDays(today, -60) ? make(year + 1) : date;
}

function weekdayDate(day: string, next: boolean, today: string): string {
  const order = '월화수목금토일';
  const gap = order.indexOf(day) - order.indexOf(weekday(today));
  return addDays(today, next ? gap + 7 : gap < 0 ? gap + 7 : gap);
}
