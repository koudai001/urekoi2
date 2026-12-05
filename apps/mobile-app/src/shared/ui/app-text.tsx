import { Text, type TextProps } from "react-native";
import { cn } from "@/shared/lib/utils";

const typeClass = {
  small: "text-sm",
  default: "text-base",
  title: "text-2xl font-bold",
};

export type AppTextProps = TextProps & {
  type?: keyof typeof typeClass;
};

export function AppText({
  type = "default",
  className,
  ...props
}: AppTextProps) {
  return <Text className={cn(typeClass[type], className)} {...props} />;
}
