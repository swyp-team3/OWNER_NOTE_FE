import { Pressable } from "react-native";
import { Art } from "../../components/art";
import { Text } from "../../components/text";

export function KakaoButton({ label, disabled = false, onPress }: { label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      className={`min-h-[3rem] flex-row items-center justify-center gap-3 rounded-md bg-[#fee500] p-3 active:scale-[0.97] active:opacity-80 ${disabled ? "opacity-40" : ""}`}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
    >
      <Art name="kakao" size={18} />
      <Text className="text-base font-medium text-black/[0.85]">{label}</Text>
    </Pressable>
  );
}
