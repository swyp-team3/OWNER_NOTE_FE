import Storage from "expo-sqlite/kv-store";

/** 앱을 꺼도 남는 저장소. 읽기와 쓰기가 바로 끝나서 첫 화면부터 저장된 내용이 보이고, 앱이 갑자기 꺼져도 마지막 내용이 남는다. */
export const disk = {
  getItem: (key: string) => Storage.getItemSync(key),
  setItem: (key: string, value: string) => Storage.setItemSync(key, value),
  removeItem: (key: string) => void Storage.removeItemSync(key),
};
