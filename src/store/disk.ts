/** 앱을 꺼도 남는 저장소. 폰은 disk.native.ts를 쓴다. */
export const disk = typeof localStorage === "undefined" ? { getItem: () => null, setItem: () => {}, removeItem: () => {} } : localStorage;
