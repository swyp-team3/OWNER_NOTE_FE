import { router, useLocalSearchParams } from "expo-router";
import { useOpen } from "../../../components/overlay";
import { Button, goBack, NotFound, Screen } from "../../../components/ui";
import { BusinessAsk } from "../../../features/deal/BusinessForm";
import { Twin } from "../../../features/deal/parts";
import { QuotePaper } from "../../../features/deal/QuotePaper";
import { missingBusiness } from "../../../features/estimate/form";
import { BillSender, useBillNo } from "../../../features/send/BillSender";
import { remaining, type Deal } from "../../../lib/deal/deal";
import { useBusinessOf, useDeal } from "../../../store/useApp";

// 16-c 청구서 미리보기
export default function BillPreview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deal = useDeal(id);
  const business = useBusinessOf(deal);
  const ask = useOpen();
  const send = useOpen();
  if (!deal) return <NotFound />;
  return (
    <Screen
      title="청구서 미리보기"
      left="back"
      footer={
        <Twin>
          <Button label="수정하기" kind="white" onPress={() => goBack()} />
          <Button label="고객에게 보내기" disabled={remaining(deal) <= 0} onPress={missingBusiness(business).length ? ask.show : send.show} />
        </Twin>
      }
    >
      <BillPaper deal={deal} business={business} />
      <BusinessAsk open={ask.open} onClose={ask.hide} business={business} />
      <BillSender deal={deal} open={send.open} onClose={send.hide} />
    </Screen>
  );
}

function BillPaper({ deal, business }: { deal: Deal; business: ReturnType<typeof useBusinessOf> }) {
  return <QuotePaper kind="bill" deal={useBillNo(deal)} business={business} onOpenQuote={() => router.push(`/estimate/${deal.id}/preview`)} />;
}
