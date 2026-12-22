import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, type TextInputProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type ScreenProps = { title: string; back?: boolean; children: ReactNode };

export function Screen({ title, back = true, children }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" enabled={Platform.OS === "android"}>
      <ScrollView
        className="flex-1 bg-white"
        contentContainerClassName="mx-auto w-full max-w-[640px] gap-5 px-5"
        contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: insets.bottom + 40 }}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
      >
        {back ? (
          <Pressable
            className="min-h-[44px] justify-center self-start pr-4 active:opacity-50"
            accessibilityRole="button"
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          >
            <Text className="text-base font-semibold text-blue-700">뒤로</Text>
          </Pressable>
        ) : null}
        <Text className="text-2xl font-bold tracking-tight text-slate-900" accessibilityRole="header">
          {title}
        </Text>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type ButtonProps = { label: string; onPress: () => void; kind?: "primary" | "plain"; disabled?: boolean };

export function Button({ label, onPress, kind = "primary", disabled = false }: ButtonProps) {
  const box = kind === "primary" ? "bg-blue-600 active:bg-blue-700" : "border border-slate-300 bg-white active:bg-slate-100";
  return (
    <Pressable
      className={`min-h-[52px] items-center justify-center rounded-xl px-5 py-3 active:scale-[0.97] ${box} ${disabled ? "opacity-40" : ""}`}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
    >
      <Text className={`text-base font-semibold ${kind === "primary" ? "text-white" : "text-slate-900"}`}>{label}</Text>
    </Pressable>
  );
}

type FieldProps = TextInputProps & { label: string; error?: string };

export function Field({ label, error, ...input }: FieldProps) {
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium text-slate-700">{label}</Text>
      <TextInput
        className={`min-h-[48px] rounded-xl border px-4 py-3 text-base text-slate-900 ${error ? "border-red-600" : "border-slate-300"}`}
        accessibilityLabel={label}
        placeholderTextColor="#64748b"
        {...input}
      />
      {error ? <Text className="text-sm text-red-700">{error}</Text> : null}
    </View>
  );
}
