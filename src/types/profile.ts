export type UserRole = "passenger" | "service_provider";

export type ServiceType = "zenoride" | "zenojourney";

export type VerificationStatus = "pending" | "approved" | "rejected";

export type Profile = {
  id: string;
  phone: string | null;
  full_name: string | null;
  role: UserRole | null;
  service_type: ServiceType | null;
  onboarding_completed: boolean;
  verification_status: VerificationStatus | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  gps_tracking_consent: boolean;
  terms_accepted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type DriverProfile = {
  user_id: string;
  license_document_url: string | null;
  vehicle_registration_document_url: string | null;
  vehicle_type: string | null;
  vehicle_owner_name: string | null;
  vehicle_owner_phone: string | null;
  zone: string;
};

export type OwnerProfile = {
  user_id: string;
  m_selen_phone: string | null;
  vehicle_make: string | null;
  vehicle_model: string | null;
  vehicle_year: number | null;
  vehicle_plate: string | null;
  vehicle_registration_document_url: string | null;
  insurance_document_url: string | null;
  daily_hire_price: number | null;
  linked_driver_name: string | null;
  linked_driver_phone: string | null;
};

export type PassengerRegistrationInput = {
  full_name: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  gps_tracking_consent: boolean;
};

export type ZenoRideRegistrationInput = {
  full_name: string;
  phone: string;
  license_document_url: string;
  vehicle_registration_document_url: string;
  vehicle_type: string;
  vehicle_owner_name: string;
  vehicle_owner_phone: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
};

export type ZenoJourneyRegistrationInput = {
  full_name: string;
  m_selen_phone: string;
  vehicle_make: string;
  vehicle_model: string;
  vehicle_year: number;
  vehicle_plate: string;
  vehicle_registration_document_url: string;
  insurance_document_url: string;
  daily_hire_price: number;
  linked_driver_name?: string;
  linked_driver_phone?: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
};
