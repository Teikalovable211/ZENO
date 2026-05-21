import { supabase } from "@/lib/supabase";
import type {
  DriverProfile,
  OwnerProfile,
  PassengerRegistrationInput,
  Profile,
  ServiceType,
  UserRole,
  ZenoJourneyRegistrationInput,
  ServiceType,
  ZenoRideRegistrationInput,
} from "@/types/profile";
import { DEFAULT_ZONE } from "@/constants/onboarding";

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    console.warn("fetchProfile:", error.message);
    return null;
  }

  return data as Profile | null;
}

export async function ensureProfile(userId: string, phone?: string | null) {
  const existing = await fetchProfile(userId);
  if (existing) return existing;

  const { data, error } = await supabase
    .from("profiles")
    .insert({ id: userId, phone: phone ?? null })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as Profile;
}

export async function updateProfile(
  userId: string,
  patch: Partial<Profile>
): Promise<{ error: string | null }> {
  const { error } = await supabase.from("profiles").update(patch).eq("id", userId);

  return { error: error?.message ?? null };
}

export async function savePassengerRegistration(
  userId: string,
  input: PassengerRegistrationInput
) {
  const { error } = await supabase.from("profiles").upsert({
    id: userId,
    full_name: input.full_name,
    role: "passenger" as UserRole,
    emergency_contact_name: input.emergency_contact_name,
    emergency_contact_phone: input.emergency_contact_phone,
    gps_tracking_consent: input.gps_tracking_consent,
    terms_accepted_at: new Date().toISOString(),
    onboarding_completed: true,
    verification_status: "approved",
    updated_at: new Date().toISOString(),
  });

  return { error: error?.message ?? null };
}

export async function saveRoleSelection(userId: string, role: UserRole) {
  const { error } = await supabase.from("profiles").upsert({
    id: userId,
    role,
    updated_at: new Date().toISOString(),
  });

  return { error: error?.message ?? null };
}

export async function saveServiceType(userId: string, serviceType: ServiceType) {
  const { error } = await supabase.from("profiles").upsert({
    id: userId,
    role: "service_provider",
    service_type: serviceType,
    updated_at: new Date().toISOString(),
  });

  return { error: error?.message ?? null };
}

export async function saveZenoRideRegistration(
  userId: string,
  input: ZenoRideRegistrationInput
) {
  const profilePatch = {
    id: userId,
    full_name: input.full_name,
    phone: input.phone,
    role: "service_provider" as UserRole,
    service_type: "zenoride" as ServiceType,
    emergency_contact_name: input.emergency_contact_name,
    emergency_contact_phone: input.emergency_contact_phone,
    terms_accepted_at: new Date().toISOString(),
    onboarding_completed: true,
    verification_status: "pending" as const,
    updated_at: new Date().toISOString(),
  };

  const { error: profileError } = await supabase.from("profiles").upsert(profilePatch);
  if (profileError) return { error: profileError.message };

  const { error: driverError } = await supabase.from("driver_profiles").upsert({
    user_id: userId,
    license_document_url: input.license_document_url,
    vehicle_registration_document_url: input.vehicle_registration_document_url,
    vehicle_type: input.vehicle_type,
    vehicle_owner_name: input.vehicle_owner_name,
    vehicle_owner_phone: input.vehicle_owner_phone,
    zone: DEFAULT_ZONE.id,
    updated_at: new Date().toISOString(),
  });

  return { error: driverError?.message ?? null };
}

export async function saveZenoJourneyRegistration(
  userId: string,
  input: ZenoJourneyRegistrationInput
) {
  const profilePatch = {
    id: userId,
    full_name: input.full_name,
    phone: input.m_selen_phone,
    role: "service_provider" as UserRole,
    service_type: "zenojourney" as ServiceType,
    emergency_contact_name: input.emergency_contact_name,
    emergency_contact_phone: input.emergency_contact_phone,
    terms_accepted_at: new Date().toISOString(),
    onboarding_completed: true,
    verification_status: "pending" as const,
    updated_at: new Date().toISOString(),
  };

  const { error: profileError } = await supabase.from("profiles").upsert(profilePatch);
  if (profileError) return { error: profileError.message };

  const { error: ownerError } = await supabase.from("owner_profiles").upsert({
    user_id: userId,
    m_selen_phone: input.m_selen_phone,
    vehicle_make: input.vehicle_make,
    vehicle_model: input.vehicle_model,
    vehicle_year: input.vehicle_year,
    vehicle_plate: input.vehicle_plate,
    vehicle_registration_document_url: input.vehicle_registration_document_url,
    insurance_document_url: input.insurance_document_url,
    daily_hire_price: input.daily_hire_price,
    linked_driver_name: input.linked_driver_name ?? null,
    linked_driver_phone: input.linked_driver_phone ?? null,
    updated_at: new Date().toISOString(),
  });

  return { error: ownerError?.message ?? null };
}

export async function fetchDriverProfile(userId: string): Promise<DriverProfile | null> {
  const { data } = await supabase
    .from("driver_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  return data as DriverProfile | null;
}

export async function fetchOwnerProfile(userId: string): Promise<OwnerProfile | null> {
  const { data } = await supabase
    .from("owner_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  return data as OwnerProfile | null;
}
