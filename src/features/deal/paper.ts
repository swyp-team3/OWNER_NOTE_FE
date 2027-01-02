import { shortDate, weekday } from '../../lib/deal/date.ts';
import { adjustmentLine, formatNumber, formatWon, fullName, nextBillNo, remaining, type Deal } from '../../lib/deal/deal.ts';
import { calculateQuote, lineAmount, taxedVat, vatShares } from '../../lib/quote/calculateQuote.ts';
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
        { name: `${deal.title}\n처음 견적`, unit: '-', quantity: 1, unitPrice: quote.supply, supply: quote.supply, vat: quote.vat },
        ...deal.added.map((a) => {
          const line = adjustmentLine(deal, a);
          const { supply, vat } = calculateQuote([line], line.vatMode);
          return { name: `${a.name}\n추가`, unit: line.unit || '-', quantity: line.quantity, unitPrice: calculateQuote([{ ...line, quantity: 1 }], line.vatMode).supply, supply, vat };
        }),
      ]
    : deal.lines.map((line, i) => {
        const amount = lineAmount(line);
        return { ...line, supply: (line.vatMode ?? deal.vatMode) === 'included' ? amount - shares[i] : amount, vat: shares[i] };
      });
  const supply = rows.reduce((n, r) => n + r.supply, 0);
  const vat = rows.reduce((n, r) => n + r.vat, 0);
  const vatNote = (bill ? vat === 0 : taxedVat(deal.lines, deal.vatMode) === 'none') ? '부가세 미적용' : '부가세 포함';

  const split = depositSplit(deal.deposit, quote.total);
  const after = `작업 완료 후${deal.dueDate ? ` · ${shortDate(deal.dueDate)}` : ''}`;
  const rate = { none: '', '30': ' 30%', '50': ' 50%', all: '', custom: '' }[deal.deposit.kind];
  const terms = !split
    ? `${formatWon(quote.total)} (${after})`
    : split.after === 0
      ? `전액 선불 ${formatWon(split.before)} (작업 전)`
      : `계약금${rate} ${formatWon(split.before)} (작업 전)\n잔금 ${formatWon(split.after)} (${after})`;
  const work = deal.workDate ? `${dots(deal.workDate)} (${weekday(deal.workDate)})` : '일정 협의';
  const account = from.account ? `${from.bank} ${from.account} (예금주 ${from.holder})` : '미입력';
  const note = bill ? deal.billNote : deal.note;
  return { bill, from, rows, supply, vat, due, issued, vatNote, terms, work, account, note, quoteSum: quote.total };
}

export const closing = (bill: boolean) => (bill ? '이 청구서는 세금계산서를 대신하지 않습니다.' : '이 견적서의 유효기간은 견적일로부터 14일입니다.');

/** 표 아래의 금액 줄. 마지막 줄을 칠해서 보인다. */
export function paperSums(deal: Deal, data: ReturnType<typeof paperData>): [string, string][] {
  const { bill, supply, vat, vatNote, due, quoteSum } = data;
  const head: [string, string][] = [['공급가액', formatNumber(supply)], ['세액', formatNumber(vat)]];
  if (!bill) return [...head, [`총 합계(${vatNote})`, formatWon(quoteSum)]];
  return [
    ...head,
    [`합계(${vatNote})`, formatNumber(supply + vat)],
    ...deal.deducted.map((a): [string, string] => [`빼는 금액 · ${a.name}`, `− ${formatNumber(a.amount)}`]),
    ...deal.payments.map((p): [string, string] => [`${p.deposit ? '계약금' : '입금'} · ${shortDate(p.date)}`, `− ${formatNumber(p.amount)}`]),
    ['청구금액', formatWon(due)],
  ];
}

/** '기타 사항'의 줄. 비어 있는 선택 칸은 빠진다. */
export const paperNotes = (deal: Deal, { bill, work, terms, note }: ReturnType<typeof paperData>): [string, string][] =>
  (bill
    ? [['견적 번호', deal.no], ['입금 예정일', deal.dueDate ? dots(deal.dueDate) : ''], ['비고', note]]
    : [['작업 날짜', work], ['작업 장소', deal.address], ['결제 조건', terms], ['비고', note]]
  ).filter((row): row is [string, string] => Boolean(row[1]));

/** 공급자 칸의 이름과 값. 등록번호와 업태·종목은 적었을 때만 나온다. */
export function paperFrom({ from, account }: ReturnType<typeof paperData>): [string, string][] {
  const kind = [from.bizType, from.bizItem].filter(Boolean);
  return [
    ...(from.number ? [['사업자 등록번호', from.number] as [string, string]] : []),
    ['대표자', from.ceo || '미입력'],
    ...(kind.length ? [[kind.length === 2 ? '업태 및 종목' : from.bizType ? '업태' : '종목', kind.join(' / ')] as [string, string]] : []),
    ['연락처', from.phone || '미입력'],
    ['소재지', from.address || '미입력'],
    ['입금처', account],
  ];
}

const esc = (value: unknown) => String(value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!).replace(/\n/g, '<br>');

/** 폰에서 PDF로 저장할 종이(A4). 내용과 순서는 QuotePaper와 같다. */
export function paperHtml(deal: Deal, business: BusinessInfo | null, kind: 'quote' | 'bill'): string {
  const data = paperData(deal, business, kind);
  const { bill, from, rows, issued } = data;
  const sums = paperSums(deal, data);
  const pair = ([a, b]: [string, string]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`;
  const rule = (name: string) => `<h2>${name}</h2>`;
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>
@page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;font:500 13.5px/1.6 "Noto Sans KR","Noto Sans CJK KR","Apple SD Gothic Neo",sans-serif;color:#171c29;word-break:keep-all;overflow-wrap:anywhere;-webkit-print-color-adjust:exact;print-color-adjust:exact}
header{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:44px}h1{margin:0;font-size:24px;line-height:40px;font-weight:600;color:#000}header span,.who small,dt,dd{color:#505761}small{font-size:13.5px}.who b{display:block;font-size:16px;line-height:32px;font-weight:600}
dl{margin:10px 0 0}dl div{display:flex;padding:2.5px 0}dt{flex:none;width:72px;font-weight:400}dd{margin:0}h2{display:flex;align-items:center;gap:13px;margin:32px 0 6px;font-size:13.5px;font-weight:500;color:#3e444e}h2:after{content:"";flex:1;border-top:1px solid #a4a8af}
table{width:100%;border-collapse:collapse}th{padding:9px 3px;color:#6f737c;font-weight:400;text-align:left}td{padding:10px 3px;border-top:1px solid #e5e7eb;vertical-align:top}tr{break-inside:avoid}.r{text-align:right;white-space:nowrap}.c{text-align:center;white-space:nowrap}
.sum{border-top:1px solid #a4a8af;padding-top:12px}.sum p{display:flex;justify-content:space-between;margin:0;padding:4px 3px;break-inside:avoid}.sum b{font-weight:600}.sum p:last-child{margin-top:6px;padding:11px 8px;border-radius:5px;background:#f3f4f6;font-weight:600}.sum p:last-child b{font-size:16px}
.etc{margin:0}.etc div{padding:9px 0;border-top:1px solid #e5e7eb}.etc div:first-child{border:0}.from{margin-top:36px}.from dl{display:flex;flex-wrap:wrap;margin-top:4px}.from dl div{margin-right:12px;padding:3px 0}.from dt{width:auto;margin-right:8px}footer{margin-top:28px;color:#6f737c;font-weight:400}</style></head><body>
<header><h1>${bill ? '청구서' : '견적서'}</h1><span>${esc(paperNo(deal, bill))}</span></header>
<div class="who"><small>수신자</small><b>${esc(fullName(deal) || '고객')} 귀하</b>${customerNo(deal) ? `<small>${esc(customerNo(deal))}</small>` : ''}<dl>${pair(['작업명', deal.title])}${pair([bill ? '청구일' : '견적일', dots(issued)])}</dl></div>
${rule('견적 내용')}<table><tr><th>No.</th><th>품명/규격</th><th class="c">단위</th><th class="c">수량</th><th class="r">단가</th><th class="r">공급가액</th><th class="r">세액</th></tr>${rows
    .map((row, i) => `<tr><td>${i + 1}</td><td>${esc(row.name)}</td><td class="c">${esc(row.unit)}</td><td class="c">${row.quantity}</td><td class="r">${formatNumber(row.unitPrice)}</td><td class="r">${formatNumber(row.supply)}</td><td class="r">${formatNumber(row.vat)}</td></tr>`)
    .join('')}</table>
<div class="sum">${sums.map(([a, b]) => `<p><span>${esc(a)}</span><b>${esc(b)}</b></p>`).join('')}</div>
${rule('기타 사항')}<dl class="etc">${paperNotes(deal, data).map(pair).join('')}</dl>
<div class="who from"><small>공급자</small><b>${esc(from.name || '미입력')}</b><dl>${paperFrom(data).map(pair).join('')}</dl></div>
<footer>${closing(bill)}</footer></body></html>`;
}

/** 저장할 파일 이름. 파일 이름에 쓸 수 없는 글자는 뺀다. */
export const paperName = (deal: Deal, kind: 'quote' | 'bill') =>
  `${[kind === 'bill' ? '청구서' : '견적서', fullName(deal), paperNo(deal, kind === 'bill')].filter(Boolean).join('_').replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 80)}.pdf`;
