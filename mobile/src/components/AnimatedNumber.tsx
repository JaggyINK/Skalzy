import { type TextProps } from "react-native";

import { useCountUp } from "../hooks/useCountUp";
import { Txt, type TxtVariant } from "./Txt";

interface AnimatedNumberProps extends TextProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  durationMs?: number;
  delayMs?: number;
  variant?: TxtVariant;
  color?: string;
}

/** Nombre qui défile jusqu'à sa valeur (XP gagnés, résultat du simulateur…). */
export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  durationMs,
  delayMs,
  ...rest
}: AnimatedNumberProps) {
  const shown = useCountUp(value, durationMs, delayMs);
  const text = shown.toLocaleString("fr-FR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return (
    <Txt accessibilityLabel={`${prefix}${value.toLocaleString("fr-FR", { maximumFractionDigits: decimals })}${suffix}`} {...rest}>
      {prefix}
      {text}
      {suffix}
    </Txt>
  );
}
