export const colors = {
  primary: "#0B3D2E",
  primaryLight: "#1A6B52",
  accent: "#F4A261",
  background: "#F8FAF9",
  surface: "#FFFFFF",
  text: "#1A1A1A",
  textMuted: "#6B7280",
  border: "#E5E7EB",
  error: "#DC2626",
  success: "#16A34A",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const typography = {
  title: { fontSize: 28, fontWeight: "700" as const },
  subtitle: { fontSize: 16, fontWeight: "400" as const },
  body: { fontSize: 16, fontWeight: "400" as const },
  label: { fontSize: 14, fontWeight: "600" as const },
  caption: { fontSize: 12, fontWeight: "400" as const },
} as const;
