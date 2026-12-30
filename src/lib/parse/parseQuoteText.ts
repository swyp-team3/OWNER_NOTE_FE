import { addDays, weekday } from '../deal/date.ts';
import type { VatMode } from '../quote/calculateQuote.ts';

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
  deposit: number | null; // 계약금
  vatMode: VatMode | null; // 부가세를 말하지 않았으면 null
};

const ONES: Record<string, number> = { 아홉: 9, 여덟: 8, 일곱: 7, 여섯: 6, 다섯: 5, 네: 4, 세: 3, 두: 2, 한: 1 };
const TENS: Record<string, number> = { 열: 10, 스물: 20, 서른: 30, 마흔: 40, 쉰: 50 };
const NATIVE: Record<string, number> = { 스무: 20, ...ONES };
for (const [ten, n] of Object.entries(TENS)) {
  NATIVE[ten] = n;
  for (const [one, m] of Object.entries(ONES)) NATIVE[ten + one] = n + m;
}
// 긴 말부터 찾아야 '열세'를 '세'로 읽지 않는다. 우리말 수는 '제한 시간'의 '한'처럼 다른 말에 붙어 있으면 읽지 않는다.
const COUNT = `\\d{1,4}\\.\\d(?!\\d)|\\d{1,3}(?:,\\d{3})+|\\d{1,5}|(?<=^|[^가-힣]|오[전후])(?:${Object.keys(NATIVE).sort((a, b) => b.length - a.length).join('|')})`;
const SINO: Record<string, number> = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
const JOBS =
  '청소|수리|설치|교체|점검|시공|제작|촬영|디자인|편집|보수|도배|이사|철거|세척|번역|공사|재시공|레슨|강의|배관|방역|인쇄|케이터링|과외';
const JOB = new RegExp(JOBS);
const COUNTABLE = '대|개|장|건|곳|벌|세트|편|종|곡|컷|페이지|쪽|매|부|켤레|마리|박스|다발|송이|그루|인분|판|칸|짝|병';
const UNITS = `${COUNTABLE}|회|평|명|시간|톤|미터`;
const PER_UNIT = `(?:(?<!\\d)1\\s?)?(?:${UNITS}|인|하나)당|(?<![가-힣])한\\s?(?:${COUNTABLE}|회|평|명|시간)에|단가|(?<![가-힣])각각?|(?<=\\s|\\d|대|개)[x×*](?=\\s*\\d)`;
const NOT_NAMES =
  '고객|사장|손님|선생|담당|담당자|우리|어머|아버|부모|그|저희|대표|실장|원장|팀장|과장|부장|점장|소장|이사|작가|기사|강사|매니저|신랑|신부|아저|아가|모든|해당|다른';
const TITLES = '고객님|고객|사장님|선생님|대표님|실장님|원장님|팀장님|과장님|부장님|점장님|소장님|이사님|작가님|기사님|강사님|매니저님|님|씨';
const SURNAMES = '김이박최정강조윤장임한오서신권황안송류유전홍고문양손배백허남심노하곽성차주우구민진나지엄채원천방공현함변염여추도석선설마길연표명기';
const SHOPS = '카페|식당|상사|학원|의원|병원|치과|약국|부동산|미용실|헤어|상회|마트|공방|스튜디오|건설|베이커리|펜션|어린이집';

// 앞이 한글이면 '비용이 십만원'의 '이'까지 숫자로 읽으므로 막는다. '총육십만원'처럼 붙여 쓰는 말만 허락한다.
const AMOUNT = '((?:\\d[\\d,.]*|(?<=^|[^가-힣]|[금총각당씩])[일이삼사오육칠팔구십백천만억])(?!\\s+\\d)(?:[\\d,.\\s]|[일이삼사오육칠팔구십백천만억])*)';
const WON_END = '원(?![장룸단목두래형])';
const WON = `(${PER_UNIT})?\\s*(?:${AMOUNT}\\s*${WON_END}|(\\d[\\d,.]*\\s*만(?:\\s*\\d\\s*천)?)(?=[\\s|.,에으이씩정짜])(?!\\s*(?:${UNITS})(?![가-힣])))(\\s?씩|짜리|\\s?[x×*](?=\\s*\\d))?`;
// 어느 금액인지 하나로 정할 수 없는 말: '10만~15만원', '8만원이나 9만원', '30만원 이하', '10만원대'
const RANGES = [
  new RegExp(`${AMOUNT}\\s*(?:원)?\\s*(?:~|(?<=[만천백억원])\\s*(?:에서|부터|이?나|또는|아니면))\\s*${AMOUNT}\\s*원(?:\\s*(?:사이|정도|까지))?`, 'g'),
  new RegExp(`${AMOUNT}\\s*원\\s*(?:대(?![가-힣])|이상|이하|미만|안쪽|내외)`, 'g'),
];

const BREAK = /[|\n]|\.(?!\d)|,(?!\d{3})/;
const CLAUSE = /(?:는데|인데|은데|니까|했고|하면|되면|해서|죠|니다|(?<!(?:^|\s)[담필수소중])요)(?=\s)/;
const JOINER = /(?:이랑|랑|하고|[과와](?=\s+[가-힣]))\s|\s및\s|\+/;
const QUANTITY = `(${COUNT})\\s*(${UNITS})(?:하고|이랑|랑|예요|이에요|이요|요|입니다|이고|인데|정도|쯤|에|을|를|은|는|만|도)?(?=[\\s,.|]|$)`;

type Mention = { phrase: string; scope: string; raw: string; quantity: number; unit: string; from: number };
type Money = { value: number; per: string | null; seg: string; from: number; to: number };

const count = (text: string) => NATIVE[text] ?? Number(text.replace(/,/g, ''));

/** '16만 5천', '160,000', '십육만', '1.5만' → 숫자. 읽을 수 없으면 null */
export function parseAmount(text: string): number | null {
  // '2, 3만'처럼 쉼표가 자릿수가 아니면 어느 금액인지 모른다.
  if (/,(?!\s*\d{3}(?!\d))(?=.*\S)/s.test(text.trim().replace(/,$/, ''))) return null;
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
  let text = ` ${source
    .replace(/["“”]/g, ' ')
    .replace(/\[(?:오전|오후)\s*\d{1,2}:\d{2}\]/g, ' ') // 카톡이 붙인 보낸 시각
    .replace(/[?!…]+/g, '.')
    .replace(/,[ \t]*\n\s*/g, ', ') // 쉼표 뒤에서 줄을 바꾼 주소
    .replace(/((?:로|길|동|읍|면|리)\s*\d[\d-]*(?:번지)?)[ \t]*\n\s*(?=(?:[가-힣○A-Za-z0-9]+[ \t]+)?(?:\d+동[ \t]*)?\d+호)/g, '$1, ') // 동·호수를 다음 줄에 쓴 주소
    .replace(/(?<![\d만천백십억원]\s?)~|~(?!\s*[\d일이삼사오육칠팔구십백천])/g, ' ')
    .replace(/\d+\s*분\s?(?:짜리|분량|길이)|(?<=^|\s)한편(?=\s)/g, ' ')
    .replace(/이사\s*(?:(?:전|후)에?|(?:갈|가는|들어가는|나가는|나온)\s?집)(?=[\s,])/g, ' ') // 이사가 맡길 작업이 아닌 말
    .replace(/[ \t]+/g, ' ')} `;
  // 찾은 부분은 '|'로 바꿔 다음 규칙이 다시 읽지 않게 한다.
  const take = <T>(pattern: RegExp, read: (m: RegExpExecArray) => T | null): T | null => {
    const match = pattern.exec(text);
    if (!match) return null;
    const found = read(match);
    if (found !== null) text = `${text.slice(0, match.index)} | ${text.slice(match.index + match[0].length)}`;
    return found;
  };

  const vatMode =
    take<VatMode>(/(?:부가세|부가가치세|vat)\s*(?:는|은|를|까지)?\s*(별도|포함|미포함|제외)(?:해서|하고|으로|로요|로|이고|이에요|예요|이며|입니다|이요|요)?(?![가-힣])(?!\s*\.?\s*(?:인가|맞))/i, (m) =>
      m[1] === '포함' ? 'included' : 'separate',
    );

  const phone =
    take(/(?:연락처|전화번호|전화|번호)?[는은:]?\s*(01[016789])[-.\s]?(\d{3,4})[-.\s]?(\d{4})/, (m) => `${m[1]}-${m[2]}-${m[3]}`) ??
    '';

  // 작업일이 아닌 날(이사 날, 지난 날), 하나로 정할 수 없는 날은 먼저 지운다. 달을 말한 날이면 뒤의 '8일'이 그 달을 따른다.
  const DAY = '(?:(\\d{1,2})\\s*월\\s*\\d{1,2}\\s*일|(?:다음\\s?주\\s*|이번\\s?주\\s*)?[월화수목금토일]요일|\\d{1,2}일|내일\\s?모레|글피|모레|내일|오늘)';
  const HOUR = `(?:(?:오전|오후)?\\s*(?:${COUNT})\\s*시(?:\\s*반)?)`;
  let saidMonth: number | null = null;
  const drop = (pattern: string) => {
    text = text.replace(new RegExp(pattern, 'g'), (_, month?: string) => {
      if (month) saidMonth = Number(month);
      return ' | ';
    });
  };
  drop(`${DAY}(?:이|에|은)?\\s*[가-힣]{1,6}(?:이라서?|라서?|이어서|여서)(?=[\\s,])`);
  drop(`${DAY}\\s*(?:이?나|또는|아니면|혹은)\\s*${DAY}(?:에|이요|요)?`);
  drop(`${HOUR}\\s*(?:이?나|또는|아니면|혹은)\\s*${HOUR}(?:에)?`);
  drop('(?:지난|저번|매)\\s?주\\s*(?:[월화수목금토일]요일)?(?:에|마다)?');

  const workDate =
    take(/(?:\d{4}\s*년\s*)?(\d{1,2})\s*월\s*(\d{1,2})\s*일(?:까지|에)?/, (m) => nextDate(Number(m[1]), Number(m[2]), today)) ??
    take(/(?:^|[\s|])(\d{1,2})\/(\d{1,2})(?=[\s|,(])/, (m) => nextDate(Number(m[1]), Number(m[2]), today)) ??
    take(/(다다음\s?주|다음\s?주|담주|이번\s?주)?\s*([월화수목금토일])요일(?:까지|에)?/, (m) => weekdayDate(m[2], m[1]?.startsWith('다다음') ? 2 : /^[다담]/.test(m[1] ?? '') ? 1 : 0, today)) ??
    take(/(내일\s?모레|글피|모레|내일|오늘)(?:까지)?/, (m) => addDays(today, { 오늘: 0, 내일: 1, 모레: 2, 글피: 3 }[(m[1].startsWith('내일') && m[1] !== '내일' ? '모레' : m[1]) as '오늘'])) ??
    // '8일 오전에'. '3일 걸려요'처럼 기간일 수 있으면 읽지 않는다.
    take(/(?<![\d월달]\s*)(\d{1,2})일(?:날)?(?:에|까지)?(?=\s*(?:오전|오후|아침|점심|저녁|\d{1,2}\s*시(?!간)))/, (m) => {
      const day = Number(m[1]);
      const month = Number(today.slice(5, 7));
      if (saidMonth) return nextDate(saidMonth, day, today);
      return nextDate(day < Number(today.slice(8)) ? (month % 12) + 1 : month, day, today);
    });

  let vagueTime: string | null = null;
  const spokenTime = take(
    new RegExp(`(오전|오후|아침|점심|저녁|밤|새벽)?\\s*(${COUNT})\\s*시(?!간|공|작|설)\\s*(?:(반)|(\\d{1,2})\\s*분)?\\s*(?:쯤|경|정도)?(?:까지)?(?:에(?![가-힣]))?`),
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

  const NAME = `[${SURNAMES}][가-힣]{2}`;
  const isName = (name: string) => (JOB.test(name) || /[요집역점]$/.test(name) ? null : name);
  const customerName =
    take(
      new RegExp(`(?:^|[\\s,|[\\]])(?!(?:${NOT_NAMES})(?:님|씨|\\s))([가-힣]{2,4}?)\\s*(?:${TITLES})(?:께서|한테|이에요|예요|입니다|이요|요|이|은|의|께|과|하고)?\\s*(?:댁|집|네)?(?:에서|에|이에요|입니다|이요|이)?(?=[\\s,.|])`),
      (m) => (JOB.test(m[1]) ? null : m[1]),
    ) ??
    take(/\[(?:카카오톡|문자|카톡)\]\s*([가-힣]{2,4})(?=\s)/, (m) => m[1]) ??
    take(/(?:이름|성함|성명|예약자)(?:은|는|:)?\s*([가-힣]{2,4}?)(?:입니다|이에요|예요|이고|이요|요)?(?=[\s,.|])/, (m) => m[1]) ??
    // 전화번호 옆이나 인사 뒤, 글 끝에 적은 이름
    take(new RegExp(`(?:\\||저는|제\\s이름은|안녕하세요[\\s.,]*)\\s*(${NAME})(?:입니다|이에요|예요|이라고|라고)?(?=\\s*[\\n,.|]|\\s*$)`), (m) => isName(m[1])) ??
    take(new RegExp(`(?:(?:^|[\\n,.|])\\s*(${NAME})|\\s(${NAME})(?:입니다|이에요|예요))(?=\\s*\\|)`), (m) => (phone ? isName(m[1] ?? m[2]) : null)) ??
    take(new RegExp(`^\\s*(${NAME})(?:입니다|이에요|예요)(?=\\s*[\\n,.])`), (m) => isName(m[1])) ??
    take(new RegExp(`(?:고객|손님)(?:은|:|\\s?이름은)\\s*(?!이사)(${NAME})(?:입니다|이에요|예요|이고|이요|요)?(?=\\s*[\\n,.|]|\\s*$)`), (m) => isName(m[1])) ??
    // 끝에 붙인 이름. '조명등입니다'처럼 물건 이름일 수 있는 끝 글자는 읽지 않는다.
    take(new RegExp(`(?:[요다]\\s|[.|]\\s*)(${NAME})(?:입니다|이에요|예요)[\\s.]*$`), (m) => (/[등창문대기실장방판구]$/.test(m[1]) ? null : isName(m[1]))) ??
    take(new RegExp(`(?:^|[\\s,.|])(${NAME})(?:입니다|이에요|예요)?\\s*(?:드림|올림)(?=[\\s,.|])`), (m) => isName(m[1])) ??
    take(new RegExp(`(?:^|[\\n,.|]|[요다]\\s)\\s*(?!우리|저희|근처|동네)([가-힣A-Za-z0-9]{1,8}(?:${SHOPS}))(?:입니다|이에요|예요)?(?=\\s*[\\n,.|]|\\s*$)`), (m) => m[1]) ??
    '';

  const tidy = (found: string) => {
    const words = found.split(' ');
    const city = words.findIndex((word) => /^(?:서울|경기|인천|부산|대구|대전|광주|울산|세종|강원|충북|충남|전북|전남|경북|경남|제주)|^[가-힣]{2,}[시도구군]$/.test(word));
    let from = city > 0 ? city : 0;
    words.forEach((word, i) => {
      if (i >= from && i < words.length - 1 && !/\d/.test(word) && (/(?:은|는|요|고|니다|에|에서|랑|님|집|집이|댁|곳은)$/.test(word) || JOB.test(word))) from = i + 1;
    });
    return words.slice(from).join(' ').trim() || null;
  };
  const address =
    take(/주소(?:는|:)?\s*([^\n|]+?)(?:입니다|이에요|예요|이고|이요)?(?=[.\n|]|\s{2}|\s*$)/, (m) =>
      JOB.test(m[1]) || new RegExp(`${WON}|(?:${COUNT})\\s*(?:${COUNTABLE})(?![가-힣])`).test(m[1]) ? null : m[1].replace(/[\s,]+$/, '') || null,
    ) ??
    // 숫자 뒤에 글자가 붙으면('별도로 5만원', '자동 2대') 번지가 아니다.
    take(
      /(?:^|[\s,|])((?:[가-힣○]+(?:시|도|구|군|읍|면|동|로|길)?\s+){0,4}(?:[가-힣○]+(?:로|길|동)(?:\s*\d+번?길)?\s*\d[\d-]*(?:번지)?(?![\d-]|(?!에서|에|입니다|이고|이에요|예요|이요)[가-힣]|[,.]\d)|\d+동\s*\d+호)(?:,?\s*(?:[가-힣○]+\s*)?\d+(?:동|층|호)(?:\s*\d+호)?)*)(?:에서|에|입니다|이고|이에요|예요|이요)?/,
      (m) => tidy(m[1]),
    ) ??
    // 동·호수를 말하지 않은 건물 이름
    take(/(?:^|[\s,|])((?:(?!저희|우리|안녕)[가-힣]+\s+)?[가-힣○]{2,}(?:아파트|빌라|빌딩|오피스텔))(?:에서|에)?(?=[\s,.|])/, (m) => tidy(m[1])) ??
    // 번지 없이 '부천시 원미구 중동'까지만 말한 곳. 두 곳이면(이사) 어느 쪽인지 모르므로 비운다.
    take(/(?:^|[\s,|])((?:(?:서울|경기|인천|부산|대구|대전|광주|울산|세종|제주|[가-힣]{2,}[시구군])\s+)+[가-힣]{1,}(?:구|군|읍|면|동|리))(?:에서|에|입니다|이고|이에요|예요|이요)?(?=[\s,.|])(?!\s*[가-힣]{2,}[시구군]\s)/, (m) => m[1]) ??
    '';

  for (const range of RANGES) text = text.replace(range, ' | ');
  text = text.replace(/~/g, ' ');

  const { items, total, deposit, rest } = readMoney(text);
  const mentions = readMentions(rest);
  const base = { customerName, phone, workDate, workTime, vagueTime, address, hasQuantity: mentions.length > 0, deposit, vatMode };
  const finish = (lines: ParsedLine[], unit = ''): ParsedQuote => {
    const first = lines[0];
    const known = lines.length > 0 && lines.every((line) => line.unitPrice !== null);
    return {
      ...base,
      title: !first ? '' : lines.length > 1 ? `${first.name} 외 ${lines.length - 1}건`.trim() : first.name && first.quantity > 1 ? `${first.name} ${first.quantity}${unit}` : first.name,
      lines,
      amount: known ? lines.reduce((sum, line) => sum + line.quantity * (line.unitPrice ?? 0), 0) : null,
    };
  };

  const priced = items.length > 1 ? priceEach(items, total, mentions, rest) : null;
  if (priced) return finish(priced);

  // 여기부터는 금액이 하나이거나, 여럿인데 무엇의 금액인지 알 수 없는 글이다.
  const item = items.length === 1 ? items[0] : null;
  const said = item ? item.value : items.length ? null : total;
  const jobs = readJobs(rest);
  if (jobs.length > 1) {
    if (said === null) return finish(jobs);
    const names = jobs.map((job) => (job.quantity > 1 ? `${job.name} ${job.quantity}` : job.name)).join(', ');
    return finish([{ name: names, quantity: 1, unitPrice: item?.per || (total !== null && total !== said) ? null : said }]);
  }

  // '회당 5만원'이면 회로 센 수량만 곱한다. 세는 말이 다르면('32평 시간당 3만원') 곱하지 않고 비운다.
  const per = item?.per ?? null;
  const unit = per && new RegExp(`^(?:1?\\s?(${UNITS}|인)당|한\\s?(${UNITS})에)`).exec(per)?.slice(1).find(Boolean);
  const same = unit ? mentions.filter((m) => m.unit === (unit === '인' ? '명' : unit)) : mentions;
  const loose = unit === '개' ? mentions.filter((m) => new RegExp(`^(?:${COUNTABLE})$`).test(m.unit)) : [];
  const used = same.length ? same : loose;
  const room = (m: Mention) => /(?:^|\s)(?:방|룸|거실|화장실|욕실|안방|주방|베란다)$/.test(m.phrase);
  const apart = used.length > 1 && used.every((m) => m.phrase) && !used.some(room);
  const unmatched = per !== null && mentions.length > 0 && (used.length === 0 || (used.length > 1 && !apart));
  // 여러 가지를 한 금액으로 말했거나 '거실이랑 방 두 개'처럼 묶어 말했으면 나누지 않고 이름에 적는다.
  const together = per === null && (used.length > 1 ? !apart || said !== null : used.length === 1 && used[0].scope !== '');
  const plain = together || apart ? withoutPhrases(rest, used) : withoutCounts(rest, used);
  const work = jobName(plain);
  if (together) {
    const details = used.map((m) => [m.scope || m.phrase, m.raw].filter(Boolean).join(' ').split(' ').filter((word) => !work.split(' ').includes(word)).join(' ')).join(', ');
    return finish([{ name: work ? `${work} (${details})` : details, quantity: 1, unitPrice: total !== null && total !== said ? null : said }]);
  }

  const many = used.reduce((n, m) => n + m.quantity, 0) || 1;
  const one = used.length === 1 ? used[0] : null;
  const fallback = one?.phrase || (item && cleanName(item.seg)) || '';
  const other = one && one.phrase && work && !work.split(' ').some((word) => one.phrase.split(' ').includes(word)) && !one.phrase.split(' ').some((word) => JOB.test(word));
  const name = !work ? fallback : other ? `${work} (${one.phrase})` : work;

  let unitPrice: number | null = null;
  let split = true;
  if (said !== null && !unmatched) {
    const asUnit = said * many;
    // 수량을 앞에서 말하고 '에어컨 8만원'이라고 다시 말하면 하나 값인지 전체 값인지 모른다.
    const again = item !== null && per === null && many > 1 && isAgain(item, rest, used);
    const unsure = again || (used.length > 1 && per === null);
    if (per !== null) unitPrice = total === null || total === asUnit ? said : null;
    else if (total !== null && total !== said) unitPrice = total === asUnit ? said : null;
    else if (unsure && total === null) unitPrice = null;
    else if (said % many === 0) unitPrice = said / many;
    else {
      split = false;
      unitPrice = said;
    }
  }
  if (apart)
    return finish(
      used.map((m) => ({
        name: !work || JOB.test(m.phrase) ? m.phrase : work.includes(' ') ? `${work} (${m.phrase})` : `${m.phrase} ${work}`,
        quantity: m.quantity,
        unitPrice,
      })),
    );
  if (!name && said === null && !mentions.length) return finish([]);
  return finish([{ name, quantity: split && !unmatched ? many : 1, unitPrice }], one?.unit);
}

/** 금액마다 무엇의 금액인지 나눈다: 품목 / 합계 / 계약금. 잔금·예산·지난번 금액은 버린다. */
function readMoney(text: string): { items: Money[]; total: number | null; deposit: number | null; rest: string } {
  const items: Money[] = [];
  let total: number | null = null;
  let deposit: number | null = null;
  let broken = false;
  let discount = false;
  let from = 0;
  let rest = '';
  for (const m of text.matchAll(new RegExp(WON, 'g'))) {
    const start = m.index;
    const end = start + m[0].length;
    const value = parseAmount(m[2] ?? m[3]);
    const before = text.slice(from, start);
    const seg = before.split(BREAK).filter((part) => part.trim()).pop() ?? '';
    const after = text.slice(end, end + 12);
    rest += `${before}${' | '.padEnd(end - start, '|').slice(0, Math.max(end - start, 1))}`;
    from = end;
    if (/^\s*(?:을|를|은|만)?\s*(?:할인|깎|빼|에누리)/.test(after)) {
      discount = true;
      continue;
    }
    if (/(?:계약금|선금|선불|착수금|예약금|선입금)[가-힣]{0,2}\s*$/.test(seg) || /^\s*(?:을|를|은)?\s*(?:먼저|미리|선입금|(?:계약금|선금)으로)/.test(after)) {
      deposit = value;
      continue;
    }
    if (/잔금|나머지|남은|잔액|작년|저번|지난번|예전|다른\s?(?:데|곳|업체)|시세|예산|원래|정가|보증금/.test(seg.split(CLAUSE).filter((part) => part.trim()).pop() ?? '') || /^이?라(?:던데|고\s?하던)|^주고/.test(after)) {
      if (/원래|정가/.test(seg)) discount = true;
      continue;
    }
    // '세척까지 하면 20만원'은 앞 금액을 더한 값이 아니면 다른 선택지이고, '하루 45만원 이틀'은 곱할 날수를 세지 못한다.
    const other = items.length > 0 && /까지\s?하면\s*$/.test(seg) && items.reduce((n, item) => n + item.value, 0) !== value;
    if (value === null || other || (/하루에?\s*$/.test(seg) && /이틀|사흘|나흘|\d\s?일/.test(text))) broken = true;
    else if (/(?:^|[^가-힣])(?:총|합계|합쳐서|합해서|합치면|전부|모두|전체|도합|토탈|다\s?(?:해서|합쳐서|합해서))\s?(?:금액|비용|액)?(?:은|는|이)?\s*$/.test(seg)) total = value;
    else items.push({ value, per: m[1] ?? m[4]?.trim() ?? null, seg: before, from: start, to: end });
  }
  rest += text.slice(from);
  discount ||= /할인|깎|에누리|서비스로/.test(text);
  // 할인을 말하면서 금액이 여럿이면 어느 쪽이 받을 돈인지 모르고, 못 읽은 금액이 있으면 합계를 믿을 수 없다.
  const wrong = broken || (discount && (items.length > 1 || /원래|정가/.test(text)));
  return { items: wrong ? [] : items, total: wrong ? null : total, deposit, rest };
}

/** 금액마다 한 줄. 이름을 모르는 금액이 있으면 null을 돌려준다. */
function priceEach(items: Money[], total: number | null, mentions: Mention[], rest: string): ParsedLine[] | null {
  const rows: { name: string; quantity: number; value: number; kind: 'unit' | 'lump' | 'price' | 'unsure' }[] = [];
  let sum = 0;
  for (const [i, item] of items.entries()) {
    const own = [...lastPart(item.seg).matchAll(new RegExp(QUANTITY, 'g'))];
    const name = cleanName(item.seg);
    if (!name) {
      // 앞에서 말한 금액을 더한 값이거나 같은 금액을 되풀이한 말
      if (i > 0 && !item.per && (item.value === sum || item.value === items[i - 1].value)) {
        if (i !== items.length - 1) return null;
        if (item.value === sum) total = sum;
        break;
      }
      return null;
    }
    const next = mentions.find((m) => m.from >= item.to && !m.phrase && !rest.slice(item.to, m.from).replace(/^\s*(?:이고|에|으로)?/, '').trim());
    const joined = own.length === 1 && JOINER.test(lastPart(item.seg).slice(0, own[0].index));
    let quantity = own.length === 1 && !joined ? count(own[0][1]) : 1;
    let kind: 'unit' | 'lump' | 'price' | 'unsure' = item.per ? 'unit' : 'lump';
    if (own.length && !quantity) quantity = 1;
    if (!own.length && next) {
      quantity = next.quantity;
      if (!item.per) kind = 'unsure';
    } else if (!own.length) {
      const words = name.split(' ').filter((word) => !JOB.test(word));
      const found = mentions.filter((m) => m.from < item.from && words.length > 0 && words.every((word) => m.phrase.split(' ').includes(word)));
      if (found.length) {
        quantity = found[0].quantity;
        // '벽걸이 2대 … 벽걸이 8만원'처럼 수량을 말한 뒤 이름을 다시 부르며 말한 금액은 하나 값으로 본다.
        if (!item.per) kind = found.length > 1 ? 'unsure' : 'price';
      }
    }
    if (joined || own.length > 1) rows.push({ name: `${name} ${own.map((q) => q[0].trim()).join(' ')}`, quantity: 1, value: item.value, kind: item.per ? 'unsure' : 'lump' });
    else rows.push({ name, quantity, value: item.value, kind });
    sum += item.value;
  }
  const all = (soft: 'unit' | 'lump' | null) => rows.map((row) => (row.kind === 'unit' || (row.kind === 'lump' && !soft) ? row.value * (row.kind === 'unit' ? row.quantity : 1) : (soft ?? 'unit') === 'unit' ? row.value * row.quantity : row.value));
  const add = (values: number[]) => values.reduce((n, value) => n + value, 0);
  // 합계를 말했으면 합계와 맞는 쪽으로 읽고, 어느 쪽도 맞지 않으면 금액을 비운다. 합계에 부가세 10%를 더해 말하기도 한다.
  const fits = (values: number[]) => total === null || add(values) === total || Math.round(add(values) * 1.1) === total;
  const values = ([null, 'unit', 'lump'] as const).map(all).find(fits);
  return rows.map((row, i) => {
    if (!values || (row.kind === 'unsure' && total === null)) return { name: row.name, quantity: row.quantity, unitPrice: null };
    return values[i] % row.quantity === 0 ? { name: row.name, quantity: row.quantity, unitPrice: values[i] / row.quantity } : { name: row.name, quantity: 1, unitPrice: values[i] };
  });
}

/** 글에서 말한 수량과 그 앞의 이름. '거실이랑 방 두 개'처럼 이름만 이어 말한 것은 scope에 함께 둔다. */
function readMentions(text: string): Mention[] {
  const found: Mention[] = [];
  let from = 0;
  for (const m of text.matchAll(new RegExp(QUANTITY, 'g'))) {
    const near = text.slice(from, m.index).split(BREAK).pop()?.split(CLAUSE).pop() ?? '';
    // '커튼 설치 거실 1개'에서 수량의 이름은 거실이다.
    const seg = near.replace(/^\s*(?:하고|이랑|랑)(?=\s)/, '').replace(new RegExp(`^.*(?:${JOBS})\\s+(?!.*(?:${JOBS}))(?!시안|수정)(?=\\S)`), '');
    from = m.index + m[0].length;
    const quantity = count(m[1]);
    const raw = `${m[1]}${/\d$/.test(m[1]) ? '' : ' '}${m[2]}`;
    // '로고 디자인 시안 3개'의 시안은 작업에 딸린 설명이고, '주 2회'는 횟수가 아니라 간격이다.
    if (!quantity || (JOB.test(seg) && /\s(?:시안|수정)\s*$/.test(seg)) || /(?:^|\s)(?:주|일주일에|하루)\s*$/.test(seg)) continue;
    const parts = seg.split(JOINER).filter((part) => part.trim());
    const scoped = parts.length > 1 && !new RegExp(`(?:${JOBS})\\s*$`).test(parts[parts.length - 2]) ? seg : '';
    const words = (part: string) => cleanName(part).split(' ').filter((word) => !scoped || !JOB.test(word)).join(' ');
    found.push({ phrase: words(parts[parts.length - 1] ?? ''), scope: scoped && words(scoped), raw, quantity, unit: m[2], from: m.index });
  }
  return found;
}

/** '수전 교체랑 배수관 교체'처럼 이어 말한 작업을 하나씩. 이어 말하지 않았으면 빈 배열 */
function readJobs(text: string): ParsedLine[] {
  for (const sentence of text.split(/[|\n]|\.(?!\d)/)) {
    const parts = sentence.split(new RegExp(`(?<=(?:${JOBS})(?:\\s*(?:${COUNT})\\s*(?:${UNITS}))?)(\\s*(?:이랑|랑|하고|과|와|도|,|\\+)\\s*|\\s+및\\s+)`));
    // split은 이음말도 넣어 돌려준다: [작업, 이음말, 작업, …]
    const jobs: ParsedLine[] = [];
    for (let i = 0; i < parts.length; i += 2) {
      const own = [...parts[i].matchAll(new RegExp(QUANTITY, 'g'))];
      const bare = parts[i].replace(new RegExp(QUANTITY, 'g'), ' ');
      const loose = i > 0 && /랑|과|와|및/.test(parts[i - 1]) ? cleanName(bare.split(/\s(?:하|해|얼마|견적|문의|부탁|가능|같이|되|될|할|예정|필요)/)[0]) : '';
      const name = jobName(bare) || (loose.split(' ').length < 3 && !/[다요지]$/.test(loose) ? loose : '');
      if (name) jobs.push({ name, quantity: own.length === 1 ? count(own[0][1]) || 1 : 1, unitPrice: null });
    }
    if (jobs.length > 1) return jobs;
  }
  return [];
}

function jobName(text: string): string {
  const job = new RegExp(`((?:[가-힣A-Za-z]+\\s+){0,2}[가-힣A-Za-z]*(?:${JOBS}))`).exec(text.replace(/ +/g, ' '))?.[1] ?? '';
  return keepWords(job).join(' ');
}

const keepWords = (text: string) =>
  text
    .split(/\s+/)
    .filter(
      (word) =>
        word &&
        !/(?:고객|님|댁|에서|까지|부터|안녕하세요|사장|가능|좀|혹시|저희|이번|합니다|니다|[가-힣]{2}요|[가-힣]는데)$/.test(word) &&
        !/^(?:아니|아|네|예|음|그럼|그러면|일단|그냥|총|약|대략|저는|제가|우리|이거|그거|이건|그건|오전|오후|아침|낮|저녁|쯤|때|일|번|했던|오전에|오후에|정도|같이|전부|모두|다|또|그리고|추가로|추가요|별도로|별도|따로|올해|올해는|월|주|한|달|중|이|그|저|더|각|에|은|는|이고|이랑|랑|하고|으로|이요|이에요|예요|입니다|이며|인데|해서|해|씩|맞죠|맞나요|이죠|[.,·:=+&/-]+)$/.test(word),
    );

const lastPart = (text: string) => {
  const tail = text.replace(/(?:(?:\s*다)?\s*(?:해서|하면|하고|하는데|하는\s?거|했는데)|\s(?:정도|약|대략|별도로|별도|따로|추가로|그냥|로)|\s(?:비용|가격|금액|요금)(?:이|은|는)?|[:=–→-]|\s)+$/, '');
  const part = tail.split(BREAK).filter((p) => p.trim()).pop() ?? '';
  return part.split(CLAUSE).filter((p) => p.trim()).pop() ?? '';
};

/** 금액이나 수량 바로 앞의 말에서 품목 이름만 남긴다. */
function cleanName(text: string): string {
  const part = lastPart(text)
    .replace(new RegExp(`(${JOBS})\\s+(?:시안|수정)\\s*(?:${COUNT})\\s*(?:개|회|번|장)`), '$1')
    .replace(new RegExp(QUANTITY, 'g'), ' ')
    .replace(/^\s*(?:이랑|랑|하고|이고|에|은|는)(?=\s)/, '');
  const words = keepWords(part);
  // '문틀은 문 하나당 3만원'은 문틀 이야기다.
  const topic = words.slice(0, -1).find((word) => /^[가-힣]{2,}(?:은|는)$/.test(word));
  const name = topic ? topic.slice(0, -1) : words.slice(-4).join(' ').replace(/(?:은|는|에|으로)$/, '').replace(/^추가$/, '');
  const last = name.at(-1) ?? '';
  const closed = (name.charCodeAt(name.length - 2) - 0xac00) % 28 > 0;
  return (name.length > 2 && last === (closed ? '을' : '를') ? name.slice(0, -1) : name).trim();
}

const withoutCounts = (text: string, used: Mention[]) =>
  used.length ? text.replace(new RegExp(QUANTITY, 'g'), ' ') : text;

function withoutPhrases(text: string, used: Mention[]): string {
  const gone = new Set(used.map((m) => m.scope || m.phrase).filter((phrase) => !JOB.test(phrase)).flatMap((phrase) => phrase.split(' ')));
  return withoutCounts(text, used).split(' ').filter((word) => !gone.has(word)).join(' ');
}

/** 수량을 말한 품목 이름을 금액 앞에서 한 번 더 불렀는가 */
function isAgain(item: Money, rest: string, used: Mention[]): boolean {
  const seg = lastPart(item.seg);
  const start = rest.lastIndexOf(seg, item.from);
  const words = cleanName(seg).split(' ');
  return used.every((m) => m.from < start && m.phrase.split(' ').some((word) => word && words.includes(word)));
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

function weekdayDate(day: string, weeks: number, today: string): string {
  const order = '월화수목금토일';
  const gap = order.indexOf(day) - order.indexOf(weekday(today));
  return addDays(today, weeks ? gap + 7 * weeks : gap < 0 ? gap + 7 : gap);
}
