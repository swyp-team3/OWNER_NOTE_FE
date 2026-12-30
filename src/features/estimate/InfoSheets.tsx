import { useState } from "react";
import { Pressable, View } from "react-native";
import { DateSheet } from "../../components/calendar";
import { SHADOW } from "../../components/icon";
import { Sheet, useOpen } from "../../components/overlay";
import { Text } from "../../components/text";
import { Button, Field, Label, PickField } from "../../components/ui";
import { useToday } from "../../components/useToday";
import { bothTimes, workLabel } from "../../lib/deal/date";
import { useApp } from "../../store/useApp";
import { followDue, formatBizNumber, formatPhone, MAX_LENGTH, type EstimateForm } from "./form";

type Props = { open: boolean; onClose: () => void; form: EstimateForm };

export const CUSTOMER_TYPES = [
  { key: "person", label: "개인" },
  { key: "business", label: "사업자" },
] as const;

/** 6 고객 정보, 6-c 사업자 고객 */
export function CustomerSheet(props: Props) {
  return (
    <Sheet open={props.open} onClose={props.onClose} title="고객 정보" text="아는 것만 채워도 돼요">
      {props.open ? <CustomerBody {...props} /> : null}
    </Sheet>
  );
}

function CustomerBody({ form, onClose }: Props) {
  const editForm = useApp((s) => s.editForm);
  const [info, setInfo] = useState(() => {
    const { customerName, phone, customerType, company, companyNumber, address } = form;
    return { customerName, phone, customerType, company, companyNumber, address };
  });
  const edit = (values: Partial<typeof info>) => setInfo((old) => ({ ...old, ...values }));
  return (
    <>
      <Field label="고객 이름" placeholder="예) 김민수" maxLength={MAX_LENGTH.name} value={info.customerName} onChangeText={(customerName) => edit({ customerName })} />
      <Field label="연락처" placeholder="010-0000-0000" maxLength={MAX_LENGTH.phone} keyboardType="phone-pad" value={info.phone} onChangeText={(v) => edit({ phone: formatPhone(v) })} />
      <View className="gap-1.5">
        <Label plain text="고객 구분" />
        <View className="flex-row gap-1 rounded-lg bg-neutral-100 p-1">
          {CUSTOMER_TYPES.map(({ key, label }) => {
            const on = key === info.customerType;
            return (
              <Pressable
                key={key}
                className={`h-10 flex-1 items-center justify-center rounded-md ${on ? "bg-white" : ""}`}
                style={on ? SHADOW.card : undefined}
                hitSlop={{ top: 4, bottom: 4 }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => edit({ customerType: key })}
              >
                <Text className={`text-sm ${on ? "font-semibold text-main" : "text-neutral-700"}`}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      {info.customerType === "business" ? (
        <>
          <Field label="상호" placeholder="예) ○○카페" maxLength={MAX_LENGTH.name} value={info.company} onChangeText={(company) => edit({ company })} />
          <Field
            label="사업자등록번호"
            placeholder="000-00-00000"
            maxLength={MAX_LENGTH.bizNumber}
            keyboardType="numbers-and-punctuation"
            value={info.companyNumber}
            onChangeText={(v) => edit({ companyNumber: formatBizNumber(v) })}
          />
        </>
      ) : null}
      <Field label="주소" placeholder="작업할 곳의 주소" maxLength={MAX_LENGTH.address} value={info.address} onChangeText={(address) => edit({ address })} />
      <Button
        label="저장"
        onPress={() => {
          editForm(info);
          onClose();
        }}
      />
    </>
  );
}

/** 6 작업 정보 */
export function WorkSheet({ error, ...props }: Props & { error?: string }) {
  return (
    <Sheet open={props.open} onClose={props.onClose} title="작업 정보">
      {props.open ? <WorkBody {...props} error={error} /> : null}
    </Sheet>
  );
}

function WorkBody({ form, error, onClose }: Props & { error?: string }) {
  const editForm = useApp((s) => s.editForm);
  const today = useToday();
  const [title, setTitle] = useState(form.title);
  const [work, setWork] = useState({ workDate: form.workDate, workTime: form.workTime });
  const date = useOpen();
  return (
    <>
      <Field
        label="견적 제목"
        need="필수"
        placeholder="예) 에어컨 청소 2대"
        maxLength={MAX_LENGTH.title}
        autoFocus={Boolean(error)}
        value={title}
        error={title.trim() ? undefined : error}
        hint="견적 목록과 고객 화면에 보이는 이름이에요"
        onChangeText={setTitle}
      />
      <PickField label="작업 일시" need="선택" value={workLabel(work.workDate, work.workTime, true)} placeholder="날짜 선택" onPress={date.show} />
      <Button
        label="저장"
        onPress={() => {
          const moved = work.workDate !== form.workDate;
          editForm({ title, ...work, vagueTime: null, ...(moved && { dueDate: followDue(form.dueDate, form.workDate, work.workDate, today) }) });
          onClose();
        }}
      />
      <DateSheet
        open={date.open}
        onClose={date.hide}
        title="작업 일시"
        withTime
        date={work.workDate}
        time={work.workTime}
        picks={form.vagueTime && !work.workTime ? bothTimes(form.vagueTime) : undefined}
        clearLabel="날짜 지우기"
        onSave={(workDate, workTime) => setWork({ workDate, workTime })}
      />
    </>
  );
}

/** 6 고객에게 전달할 내용 */
export function NoteSheet(props: Props) {
  return (
    <Sheet open={props.open} onClose={props.onClose} title="고객에게 전달할 내용" text="견적서의 비고 칸에 들어가요">
      {props.open ? <NoteBody {...props} /> : null}
    </Sheet>
  );
}

function NoteBody({ form, onClose }: Props) {
  const editForm = useApp((s) => s.editForm);
  const [note, setNote] = useState(form.note);
  return (
    <>
      <Field placeholder="예) 주차 공간이 있으면 미리 알려 주세요" accessibilityLabel="고객에게 전달할 내용" maxLength={MAX_LENGTH.note} multiline autoFocus value={note} onChangeText={setNote} />
      <Button
        label="저장"
        onPress={() => {
          editForm({ note });
          onClose();
        }}
      />
    </>
  );
}
