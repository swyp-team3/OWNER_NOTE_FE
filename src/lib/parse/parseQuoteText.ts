import { addDays, weekday } from '../deal/date.ts';

export type ParsedLine = { name: string; quantity: number; unitPrice: number | null };
export type ParsedQuote = {
  customerName: string;
  phone: string;
  workDate: string | null;
  workTime: string | null;
  address: string;
  title: string;
  lines: ParsedLine[];
  hasQuantity: boolean;
  amount: number | null;
};

const NATIVE: Record<string, number> = {
  열두: 12, 열한: 11, 열: 10, 아홉: 9, 여덟: 8, 일곱: 7, 여섯: 6, 다섯: 5, 네: 4, 세: 3, 두: 2, 한: 1,
};
const COUNT = `\\d{1,3}|${Object.keys(NATIVE).join('|')}`;
const SINO: Record<string, number> = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
const JOBS =
  '청소|수리|설치|교체|점검|시공|제작|촬영|디자인|편집|보수|도배|이사|철거|세척|번역|공사|재시공|레슨|강의|배관|방역|인쇄|케이터링';
const NOT_NAMES = new Set(['고객', '사장', '손님', '선생', '담당', '우리', '어머', '아버', '그', '저희']);

const count = (text: string) => NATIVE[text] ?? Number(text);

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
  let text = ` ${source.replace(/["“”~]/g, ' ').replace(/[ \t]+/g, ' ')} `;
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

  const AMOUNT = '((?:\\d[\\d,.]*|[일이삼사오육칠팔구십백천만억])(?:[\\d,.\\s]|[일이삼사오육칠팔구십백천만억])*)';
  let perUnit = false;
  const amount =
    take(new RegExp(`(대당|개당|장당|건당|평당|한\\s?대에|한\\s?개에|단가)?\\s*${AMOUNT}\\s*원(?:이요|이에요|입니다|이고|으로|에)?`), (m) => {
      const value = parseAmount(m[2]);
      if (value !== null) perUnit = Boolean(m[1]);
      return value;
    }) ??
    take(/(대당|개당|장당|건당|평당)?\s*(\d[\d,.]*\s*만(?:\s*\d\s*천)?)(?=[\s|.,에으이])/, (m) => {
      const value = parseAmount(m[2]);
      if (value !== null) perUnit = Boolean(m[1]);
      return value;
    });

  const workDate =
    take(/(\d{1,2})\s*월\s*(\d{1,2})\s*일(?:에)?/, (m) => nextDate(Number(m[1]), Number(m[2]), today)) ??
    take(/(?:^|[\s|])(\d{1,2})\/(\d{1,2})(?=[\s|,(])/, (m) => nextDate(Number(m[1]), Number(m[2]), today)) ??
    take(/(다음\s?주|이번\s?주)?\s*([월화수목금토일])요일(?:에)?/, (m) => weekdayDate(m[2], m[1]?.startsWith('다음') ?? false, today)) ??
    take(/(글피|모레|내일|오늘)/, (m) => addDays(today, { 오늘: 0, 내일: 1, 모레: 2, 글피: 3 }[m[1] as '오늘']));

  const workTime = take(
    new RegExp(`(오전|오후|아침|점심|저녁|밤|새벽)?\\s*(${COUNT})\\s*시(?!간|공|작|설)\\s*(?:(반)|(\\d{1,2})\\s*분)?\\s*(?:쯤|경|정도)?(?:에)?`),
    (m) => {
      let hour = count(m[2]);
      if (hour > 24) return null;
      const evening = ['오후', '저녁', '밤', '점심'].includes(m[1]);
      // 오전·오후를 말하지 않은 1~6시는 낮으로 본다. 화면에서 고칠 수 있다.
      if (hour < 12 && (evening || (!m[1] && hour <= 6))) hour += 12;
      if (hour === 12 && ['오전', '새벽'].includes(m[1])) hour = 0;
      const minute = m[3] ? 30 : Number(m[4] ?? 0);
      return hour < 24 && minute < 60 ? `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}` : null;
    },
  );

  const customerName =
    take(/(?:^|[\s,|[\]])([가-힣]{2,4}?)\s*(?:고객님|고객|사장님|선생님|님|씨)(?:이|은|의)?\s*(?:댁|집|네)?(?:에서|에|이)?(?=[\s,.|])/, (m) =>
      NOT_NAMES.has(m[1]) ? null : m[1],
    ) ??
    take(/\[(?:카카오톡|문자|카톡)\]\s*([가-힣]{2,4})(?=\s)/, (m) => m[1]) ??
    '';

  const address =
    take(/주소(?:는|:)?\s*([^\n|]+?)(?:입니다|이에요|예요|이고|이요)?(?=[.\n|]|\s{2}|$)/, (m) => m[1].trim() || null) ??
    take(
      /(?:^|[\s,|])((?:[가-힣○]+(?:시|도|구|군|읍|면|동|로|길)?\s+){0,4}(?:[가-힣○]+(?:로|길|동)\s*\d[\d-]*(?:번지)?|\d+동\s*\d+호)(?:,?\s*(?:[가-힣○]+\s*)?\d+(?:동|층|호)(?:\s*\d+호)?)*)(?:에서|에|입니다|이고)?/,
      (m) => m[1].trim(),
    ) ??
    '';

  const quantities: { noun: string; quantity: number; unit: string }[] = [];
  text = text.replace(
    new RegExp(`([가-힣A-Za-z]+)?\\s*(${COUNT})\\s*(대|개|장|건|회|평|곳|명|벌|세트|시간)(?:하고|이랑|랑|예요|이에요|입니다|을|를|만)?(?=[\\s,.|])`, 'g'),
    (_, noun: string | undefined, amountText: string, unit: string) => {
      quantities.push({ noun: noun ?? '', quantity: count(amountText), unit });
      return ` ${noun ?? ''} `;
    },
  );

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
    address,
    title: work && total > 1 ? `${work} ${total}${quantities[0].unit}` : work,
    lines,
    hasQuantity: quantities.length > 0,
    amount: amount === null ? null : perUnit ? amount * total : amount,
  };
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
