export type ModuleTab =
  | "survival"
  | "first-aid"
  | "medical-id"
  | "emergency-calls"
  | "sos-signal"
  | "lightning";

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

export type FirstAidLanguage = "en" | "hi";

export interface FirstAidLocaleContent {
  title: string;
  summary: string;
  doSteps: string[];
  dontSteps: string[];
}

export interface FirstAidTopic extends FirstAidLocaleContent {
  id: string;
  shortTag: string;
  severityLabel: string;
  hi?: FirstAidLocaleContent;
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
  photoDataUrl?: string;
}
