export type ModuleTab =
  | "survival"
  | "first-aid"
  | "medical-id"
  | "emergency-calls"
  | "sos-signal";

export type DisasterScenario = "flood" | "cyclone" | "earthquake" | "heatwave";

export type WaterClarity = "clear" | "cloudy";

export interface HouseholdProfile {
  adults: number;
  children: number;
  elderly: number;
  scenario: DisasterScenario;
  days: number;
}

export interface ChecklistItem {
  id: string;
  label: string;
  category: "Core" | "Water & Health" | "Scenario";
}

export interface FirstAidTopic {
  id: string;
  title: string;
  shortTag: string;
  severityLabel: string;
  summary: string;
  doSteps: string[];
  dontSteps: string[];
}

export type BloodGroup = "A+" | "A-" | "B+" | "B-" | "AB+" | "AB-" | "O+" | "O-";

export interface MedicalIdProfile {
  fullName: string;
  age: string;
  gender?: string;
  bloodGroup: BloodGroup;
  allergies: string;
  medications?: string;
  emergencyContactName: string;
  emergencyPhone: string;
  secondaryContact?: string;
  location: string;
}
