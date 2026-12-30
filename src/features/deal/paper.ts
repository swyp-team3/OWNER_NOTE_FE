import { shortDate, timeLabel, weekday } from '../../lib/deal/date.ts';
import { formatNumber, formatWon, fullName, koreanAmount, nextBillNo, remaining, type Deal } from '../../lib/deal/deal.ts';
import { calculateQuote, lineAmount, splitVat, taxedVat, vatShares } from '../../lib/quote/calculateQuote.ts';
import { todayInSeoul } from '../../lib/receivable/receivable.ts';
import { depositSplit, EMPTY_BUSINESS, type BusinessInfo } from '../estimate/form.ts';

const day = (iso: string) => todayInSeoul(new Date(iso));
export const dots = (date: string) => date.split('-').map(Number).join('. ') + '.';

/** 종이에 적을 번호. 견적번호는 보낸 뒤에만 보인다(개발팀 1차 회의 12-28). */
export const paperNo = (deal: Deal, bill: boolean) => (bill ? (deal.billNo ?? nextBillNo([], day(deal.billedAt ?? new Date().toISOString()))) : deal.sentAt ? deal.no : '');

/** 받는 사람 이름 아래에 적을 사업자 고객의 등록번호 */
export const customerNo = (deal: Deal) => (deal.customerType === 'business' && deal.companyNumber ? `등록번호 ${deal.companyNumber}` : '');

/** 견적서·청구서 종이에 들어갈 값. 화면(QuotePaper)과 PDF(paperHtml)가 같이 쓴다. */
export function paperData(deal: Deal, business: BusinessInfo | null, kind: 'quote' | 'bill') {
  const bill = kind === 'bill';
  const from = { ...EMPTY_BUSINESS, ...business };
  const quote = calculateQuote(deal.lines, deal.vatMode);
  const due = bill ? Math.max(remaining(deal), 0) : quote.total;
  const issued = day(bill ? (deal.billedAt ?? new Date().toISOString()) : deal.createdAt);
  const shares = vatShares(deal.lines, deal.vatMode);
  const rows = bill
    ? [
        { name: `${deal.title}\n처음 견적`, unit: '', quantity: 1, unitPrice: quote.supply, supply: quote.supply, vat: quote.vat },
        ...deal.added.map((a) => {
          const { supply, vat } = splitVat(a.amount, taxedVat(deal.lines, deal.vatMode));
          return { name: `${a.name}\n추가`, unit: '', quantity: 1, unitPrice: supply, supply, vat };
        }),
      ]
    : deal.lines.map((line, i) => {
        const amount = lineAmount(line);
        return { ...line, supply: (line.vatMode ?? deal.vatMode) === 'included' ? amount - shares[i] : amount, vat: shares[i] };
      });
  const supply = rows.reduce((n, r) => n + r.supply, 0);
  const vat = rows.reduce((n, r) => n + r.vat, 0);
  const vatNote = taxedVat(deal.lines, deal.vatMode) === 'none' ? '부가세 미적용' : '부가세 포함';

  const split = depositSplit(deal.deposit, quote.total);
  const after = `작업 완료 후${deal.dueDate ? ` · ${shortDate(deal.dueDate)}` : ''}`;
  const rate = { none: '', '30': ' 30%', '50': ' 50%', all: '', custom: '' }[deal.deposit.kind];
  const terms = !split
    ? `${formatWon(quote.total)} (${after})`
    : split.after === 0
      ? `전액 선불 ${formatWon(split.before)} (작업 전)`
      : `계약금${rate} ${formatWon(split.before)} (작업 전)\n잔금 ${formatWon(split.after)} (${after})`;
  const work = deal.workDate ? `${dots(deal.workDate)} (${weekday(deal.workDate)})${deal.workTime ? ` ${timeLabel(deal.workTime)}` : ''}` : deal.workTime ? `날짜 협의, ${timeLabel(deal.workTime)}` : '일정 협의';
  const account = from.account ? `${from.bank} ${from.account} (예금주 ${from.holder})` : '미입력';
  const note = bill ? deal.billNote : deal.note;
  return { bill, from, rows, supply, vat, due, issued, vatNote, terms, work, account, note, quoteSum: quote.total };
}

export const closing = (deal: Deal, bill: boolean) =>
  bill ? '이 청구서는 세금계산서를 대신하지 않습니다.' : taxedVat(deal.lines, deal.vatMode) === 'none' ? '부가가치세를 적용하지 않은 금액입니다.' : '위 금액은 부가가치세 포함 금액입니다.';

const esc = (value: unknown) => String(value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!).replace(/\n/g, '<br>');

/** 폰에서 PDF로 저장할 종이. 내용과 순서는 QuotePaper와 같다. */
export function paperHtml(deal: Deal, business: BusinessInfo | null, kind: 'quote' | 'bill'): string {
  const { bill, from, rows, supply, vat, due, issued, vatNote, terms, work, account, note, quoteSum } = paperData(deal, business, kind);
  const wide = (label: string, value: string) => `<tr><th class="l">${label}</th><td colspan="3">${esc(value || '미입력')}</td></tr>`;
  const twin = (a: string, x: string, b: string, y: string) => `<tr><th class="l">${a}</th><td>${esc(x || '미입력')}</td><th class="l s">${b}</th><td>${esc(y || '미입력')}</td></tr>`;
  const span = bill ? 4 : 5;
  const total = (label: string, value: string, strong = '') => `<tr class="${strong || 't'}"><th colspan="${span}">${esc(label)}</th><td class="r" colspan="2">${esc(value)}</td></tr>`;
  const dates = bill
    ? [`청구번호 ${paperNo(deal, bill)}`, `청구일자 ${dots(issued)}`, deal.dueDate ? `입금 예정일 ${dots(deal.dueDate)}` : '']
    : [deal.sentAt ? `견적번호 ${paperNo(deal, bill)}` : '', `견적일자 ${dots(issued)}`, '유효기간 견적일로부터 14일'];
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>
@page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;font:12px/1.5 "Noto Sans KR","Noto Sans CJK KR","Apple SD Gothic Neo",sans-serif;color:#171717;word-break:keep-all;overflow-wrap:anywhere;-webkit-print-color-adjust:exact}
h1{margin:0 0 16px;text-align:center;font-size:28px;letter-spacing:12px;text-indent:12px}.top{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:12px}.top b{font-size:17px}.top div:last-child{text-align:right}
table{width:100%;border-collapse:collapse;border:1.5px solid #222832;margin-bottom:12px}th,td{border:1px solid #d1d5db;padding:7px 8px;text-align:left;vertical-align:middle}th{background:#e5e7eb;text-align:center;font-weight:700}th.l{background:#f3f4f6;font-weight:400;text-align:left;width:92px}th.s{width:56px}tr{break-inside:avoid}
.r{text-align:right;white-space:nowrap}.c{text-align:center;white-space:nowrap}.big td,.sum td{font-size:15px;font-weight:700;text-align:right}.sum th{width:150px}.t th{font-weight:400}p{text-align:center;color:#525252;margin:0}</style></head><body>
<h1>${bill ? '청구서' : '견적서'}</h1>
<div class="top"><div><b>${esc(fullName(deal) || '고객')} 귀하</b><br>${customerNo(deal) ? `${esc(customerNo(deal))}<br>` : ''}아래와 같이 ${bill ? '청구' : '견적'}합니다.</div><div>${dates.filter(Boolean).map(esc).join('<br>')}</div></div>
<table><tr><th colspan="4">공급자</th></tr>${from.number ? wide('등록번호', from.number) : ''}${twin('상호', from.name, '성명', from.ceo)}${wide('사업장 주소', from.address)}${from.bizType && from.bizItem ? twin('업태', from.bizType, '종목', from.bizItem) : from.bizType || from.bizItem ? wide(from.bizType ? '업태' : '종목', from.bizType || from.bizItem) : ''}${wide('전화', from.phone)}</table>
<table>${bill ? '' : wide('작업명', deal.title)}<tr class="sum"><th>${bill ? '청구금액<br>(남은 금액)' : '합계금액<br>(공급가액+세액)'}</th><td colspan="3">일금 ${koreanAmount(due)} 원정<br>(₩${formatNumber(due)})</td></tr></table>
<table><tr><th>No</th><th>품명 / 규격</th>${bill ? '' : '<th>단위</th>'}<th>수량</th><th>단가</th><th>공급가액</th><th>세액</th></tr>${rows
    .map(
      (row, i) =>
        `<tr><td class="c">${i + 1}</td><td>${esc(row.name)}</td>${bill ? '' : `<td class="c">${esc(row.unit)}</td>`}<td class="r">${row.quantity}</td><td class="r">${formatNumber(row.unitPrice)}</td><td class="r">${formatNumber(row.supply)}</td><td class="r">${formatNumber(row.vat)}</td></tr>`,
    )
    .join('')}<tr><th colspan="${span}">합 계</th><td class="r"><b>${formatNumber(supply)}</b></td><td class="r"><b>${formatNumber(vat)}</b></td></tr>${
    bill
      ? total(`합계 (${vatNote})`, formatNumber(supply + vat)) +
        (deal.deducted.map((a) => total(`빼는 금액 · ${a.name}`, `− ${formatNumber(a.amount)}`)).join('') || total('빼는 금액', '0')) +
        deal.payments.map((p) => total(`기입금 · ${shortDate(p.date)}${p.deposit ? ' 계약금' : ''}`, `− ${formatNumber(p.amount)}`)).join('') +
        total('청구금액', formatWon(due), 'big')
      : total(`총 합계 (${vatNote})`, formatWon(quoteSum), 'big')
  }</table>
<table>${bill ? wide('견적 번호', deal.no) : wide('작업 일시', work) + (deal.address ? wide('작업 장소', deal.address) : '') + wide('결제 조건', terms)}${wide('입금 계좌', account)}${note ? wide('비고', note) : ''}</table>
<p>${closing(deal, bill)}</p></body></html>`;
}

/** 저장할 파일 이름. 파일 이름에 쓸 수 없는 글자는 뺀다. */
export const paperName = (deal: Deal, kind: 'quote' | 'bill') =>
  `${[kind === 'bill' ? '청구서' : '견적서', fullName(deal), paperNo(deal, kind === 'bill')].filter(Boolean).join('_').replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 80)}.pdf`;
