import { Stack } from "expo-router";
import { colors } from "@/constants/theme";

export default function DispatchLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
