import { rem } from "nativewind";
import { Dimensions, useWindowDimensions } from "react-native";

/** 기준은 화면 폭 384(갤럭시 A24). 더 넓은 폰은 폭만큼 글자, 버튼, 여백을 함께 키운다. 태블릿과 펼친 폴드, PC 웹은 그대로 둔다. */
const scaleOf = (width: number) => (width < 600 ? Math.min(Math.max(width / 384, 1), 1.15) : 1);

const apply = (width: number) => rem.set(16 * scaleOf(width));
apply(Dimensions.get("window").width);
Dimensions.addEventListener("change", ({ window }) => apply(window.width));

/** className의 rem이 아닌 숫자 크기(그림, 직접 잡은 여백)에 곱한다. */
export const useScale = () => scaleOf(useWindowDimensions().width);
