// The "Only 3 left" message, the same on cards and the product page.
import type { CSSProperties } from "react";
import { FONTS } from "./tokens";

export { limitedText } from "@/lib/products/details";

export const LIMITED_STYLE: CSSProperties = { fontFamily: FONTS.sans, fontSize: "0.8125rem", fontWeight: 700, color: "#9A3412" };
