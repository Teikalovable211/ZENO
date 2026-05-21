import type { Href } from "expo-router";
import type { Profile } from "@/types/profile";

export function getDashboardRoute(profile: Profile): Href {
  if (profile.role === "passenger") {
    return "/(app)/(passenger)/home";
  }

  if (profile.service_type === "zenoride") {
    return "/(app)/(driver)/home";
  }

  if (profile.service_type === "zenojourney") {
    return "/(app)/(owner)/home";
  }

  return "/(onboarding)/role";
}

export function getOnboardingRoute(profile: Profile | null): Href {
  if (!profile || !profile.role) {
    return "/(onboarding)/role";
  }

  if (profile.role === "passenger") {
    if (!profile.onboarding_completed) {
      return "/(onboarding)/passenger";
    }
    return getDashboardRoute(profile);
  }

  if (profile.role === "service_provider") {
    if (!profile.service_type) {
      return "/(onboarding)/service-type";
    }

    if (!profile.onboarding_completed) {
      if (profile.service_type === "zenoride") {
        return "/(onboarding)/zenoride";
      }
      return "/(onboarding)/zenojourney";
    }

    if (profile.verification_status === "pending") {
      return "/(onboarding)/pending";
    }

    if (profile.verification_status === "rejected") {
      return "/(onboarding)/pending";
    }

    return getDashboardRoute(profile);
  }

  return "/(onboarding)/role";
}

export function getPostAuthRoute(
  profile: Profile | null,
  hasSeenWelcome: boolean
): Href {
  if (!hasSeenWelcome) {
    return "/welcome";
  }

  if (!profile) {
    return "/(onboarding)/role";
  }

  if (profile.onboarding_completed) {
    if (
      profile.role === "service_provider" &&
      profile.verification_status === "pending"
    ) {
      return "/(onboarding)/pending";
    }
    return getDashboardRoute(profile);
  }

  return getOnboardingRoute(profile);
}
