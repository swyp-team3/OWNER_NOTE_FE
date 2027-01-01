import { router, useLocalSearchParams } from "expo-router";
import { useOpen } from "../../../components/overlay";
import { Button, goBack, NotFound, Screen } from "../../../components/ui";
import { BusinessAsk } from "../../../features/deal/BusinessForm";
import { Twin } from "../../../features/deal/parts";
import { QuotePaper } from "../../../features/deal/QuotePaper";
import { missingBusiness } from "../../../features/estimate/form";
import { useBillNo } from "../../../features/send/useBillNo";
import { remaining, type Deal } from "../../../lib/deal/deal";
import { useBusinessOf, useDeal } from "../../../store/useApp";

// 16-c 청구서 미리보기. 청구서는 거래마다 한 번만 보내므로, 보낸 뒤에는 보기만 한다.
export default function BillPreview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeal(id);
  const business = useBusinessOf(deal);
  const ask = useOpen();
  if (!deal) return <NotFound />;
  return (
    <Screen
      title={deal.billedAt ? "보낸 청구서" : "청구서 미리보기"}
      left="back"
      footer={
        deal.billedAt ? undefined : (
          <Twin>
            <Button label="수정하기" kind="white" onPress={() => goBack()} />
            <Button label="청구서 보내기" disabled={remaining(deal) <= 0} onPress={missingBusiness(business).length ? ask.show : () => router.push(`/deal/${deal.id}/bill-send`)} />
          </Twin>
        )
      }
    >
      <BillPaper deal={deal} business={business} />
      <BusinessAsk open={ask.open} onClose={ask.hide} business={business} />
    </Screen>
  );
}

function BillPaper({ deal, business }: { deal: Deal; business: ReturnType<typeof useBusinessOf> }) {
  return <QuotePaper kind="bill" deal={useBillNo(deal)} business={business} onOpenQuote={() => router.push(`/estimate/${deal.id}/preview`)} />;
}
