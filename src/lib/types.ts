// Row shapes for the tables used by the app (kept in step with supabase/migrations).

export type StaffRole = "driver" | "conductor";
export type PayType = "daily" | "per_trip" | "percent_of_income" | "none";
export type DutyStatus = "planned" | "active" | "closed";

export type Route = {
  id: string;
  org_id: string;
  route_no: string | null;
  name: string;
  start_point: string;
  end_point: string;
  distance_km: number;
  active: boolean;
};

export type Bus = {
  id: string;
  org_id: string;
  reg_no: string;
  nickname: string | null;
  default_route_id: string | null;
  seats: number | null;
  permit_no: string | null;
  permit_expiry: string | null;
  insurance_expiry: string | null;
  revenue_licence_expiry: string | null;
  emission_test_expiry: string | null;
  fitness_cert_expiry: string | null;
  active: boolean;
};

export type Staff = {
  id: string;
  org_id: string;
  user_id: string | null;
  full_name: string;
  phone: string | null;
  nic: string | null;
  role: StaffRole;
  pay_type: PayType;
  pay_rate: number;
  default_bus_id: string | null;
  driving_licence_expiry: string | null;
  active: boolean;
};

export type FareValue = {
  id: string;
  org_id: string;
  amount: number;
  sort_order: number;
  active: boolean;
};

export type DutyDay = {
  id: string;
  org_id: string;
  bus_id: string;
  duty_date: string;
  route_id: string | null;
  driver_id: string | null;
  conductor_id: string | null;
  start_odometer: number | null;
  end_odometer: number | null;
  km: number | null;
  status: DutyStatus;
};

export const BUS_EXPIRY_FIELDS = [
  ["permit_expiry", "bus.permitExpiry"],
  ["insurance_expiry", "bus.insuranceExpiry"],
  ["revenue_licence_expiry", "bus.revenueExpiry"],
  ["emission_test_expiry", "bus.emissionExpiry"],
  ["fitness_cert_expiry", "bus.fitnessExpiry"],
] as const;
