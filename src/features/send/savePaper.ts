import type { Deal } from "../../lib/deal/deal";
import type { BusinessInfo } from "../estimate/form";

/** 웹에서 앱 화면이 아니라 견적서·청구서 종이만 인쇄한다. 폰은 savePaper.native.ts를 쓴다. */
export async function savePaper(_deal: Deal, _business: BusinessInfo | null, _kind: "quote" | "bill"): Promise<boolean> {
  const source = document.getElementById("print-source");
  if (!source) return false;
  const page = document.createElement("div");
  page.id = "print-page";
  page.innerHTML = source.innerHTML;
  const style = document.createElement("style");
  style.textContent =
    "#print-page{display:none}@media print{html,body{height:auto!important;overflow:visible!important}body>*:not(#print-page){display:none!important}#print-page{display:block;padding:0 13px}}";
  document.body.append(page, style);
  const clean = () => (page.remove(), style.remove());
  window.addEventListener("afterprint", clean, { once: true });
  window.print();
  return true;
}
