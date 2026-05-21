import AsyncStorage from "@react-native-async-storage/async-storage";

const KEYS = {
  HAS_SEEN_WELCOME: "zeno_has_seen_welcome",
} as const;

export async function getHasSeenWelcome(): Promise<boolean> {
  const value = await AsyncStorage.getItem(KEYS.HAS_SEEN_WELCOME);
  return value === "true";
}

export async function setHasSeenWelcome(): Promise<void> {
  await AsyncStorage.setItem(KEYS.HAS_SEEN_WELCOME, "true");
}
