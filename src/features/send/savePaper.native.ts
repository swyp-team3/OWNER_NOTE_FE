import { File, Paths } from "expo-file-system";
import { printToFileAsync } from "expo-print";
import { shareAsync } from "expo-sharing";
import type { Deal } from "../../lib/deal/deal";
import type { BusinessInfo } from "../estimate/form";
import { paperHtml, paperName } from "../deal/paper";

/** 견적서·청구서를 PDF로 만들고 공유 창을 연다. 파일 앱에 저장하거나 카카오톡으로 보낼 수 있다. */
export async function savePaper(deal: Deal, business: BusinessInfo | null, kind: "quote" | "bill"): Promise<boolean> {
  try {
    const { uri } = await printToFileAsync({ html: paperHtml(deal, business, kind) });
    const named = new File(Paths.cache, paperName(deal, kind));
    if (named.exists) named.delete();
    const made = new File(uri);
    await made.move(named);
    await shareAsync(named.uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: kind === "bill" ? "청구서 PDF" : "견적서 PDF" });
    return true;
  } catch {
    return false;
  }
}
