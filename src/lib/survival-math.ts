import type {
  ChecklistItem,
  DisasterScenario,
  HouseholdProfile,
  WaterClarity,
} from "@/types/aapda";

export interface SurvivalMetrics {
  totalPersons: number;
  drinkingWaterLiters: number;
  hygieneWaterLiters: number;
  totalWaterLiters: number;
  foodKcal: number;
  orsPackets: number;
  backupPowerMah: number;
  heatwaveAdjusted: boolean;
}

export interface PurificationDose {
  volumeLiters: number;
  clarity: WaterClarity;
  dropsPerLiter: number;
  totalDrops: number;
  bleachMl: number;
  targetPpm: string;
  rollingBoilMinutes: number;
  requiresPreFiltration: boolean;
}

/**
 * Computes WHO / NDMA Sphere-aligned 1-to-7 day survival requirements.
 * Heatwave scenarios apply a +25% physiological hydration multiplier.
 */
export function calculateSurvivalMetrics(profile: HouseholdProfile): SurvivalMetrics {
  const adults = Math.max(0, profile.adults);
  const children = Math.max(0, profile.children);
  const elderly = Math.max(0, profile.elderly);
  const days = Math.min(7, Math.max(1, profile.days));
  const totalPersons = adults + children + elderly;

  const heatwaveAdjusted = profile.scenario === "heatwave";
  const hydrationMultiplier = heatwaveAdjusted ? 1.25 : 1.0;

  const dailyDrinkingBase = adults * 3.0 + children * 2.0 + elderly * 3.5;
  const drinkingWaterLiters = Number((dailyDrinkingBase * days * hydrationMultiplier).toFixed(1));
  const hygieneWaterLiters = Number((totalPersons * 12.0 * days).toFixed(1));
  const totalWaterLiters = Number((drinkingWaterLiters + hygieneWaterLiters).toFixed(1));

  const foodKcal = (adults * 2100 + children * 1500 + elderly * 1850) * days;

  const orsPerPersonPerDay =
    profile.scenario === "flood" || profile.scenario === "heatwave" ? 3 : 2;
  const orsPackets = totalPersons * orsPerPersonPerDay * days;

  // Base 1500 mAh/day for shared emergency radio/torch + 1800 mAh/person/day for mobile comms
  const backupPowerMah = totalPersons > 0 ? (totalPersons * 1800 + 1500) * days : 0;

  return {
    totalPersons,
    drinkingWaterLiters,
    hygieneWaterLiters,
    totalWaterLiters,
    foodKcal,
    orsPackets,
    backupPowerMah,
    heatwaveAdjusted,
  };
}

/**
 * Computes 5% Sodium Hypochlorite (NaOCl) disinfection dosage and thermal boil times.
 * 1 standard dropper drop ≈ 0.05 mL.
 */
export function calculatePurificationDose(
  volumeLiters: number,
  clarity: WaterClarity
): PurificationDose {
  const safeVolume = Math.max(1, Math.min(200, volumeLiters));
  const dropsPerLiter = clarity === "clear" ? 2 : 4;
  const totalDrops = Math.round(safeVolume * dropsPerLiter);
  const bleachMl = Number((totalDrops * 0.05).toFixed(2));

  return {
    volumeLiters: safeVolume,
    clarity,
    dropsPerLiter,
    totalDrops,
    bleachMl,
    targetPpm: clarity === "clear" ? "~5 ppm initial (0.5–2 ppm residual)" : "~10 ppm initial (demand-adjusted)",
    rollingBoilMinutes: clarity === "clear" ? 1 : 3,
    requiresPreFiltration: clarity === "cloudy",
  };
}

const CORE_GOBAG_ITEMS: ChecklistItem[] = [
  { id: "core-id", label: "Laminated Emergency Medical QR ID & Aadhaar/ID copies in a waterproof pouch", category: "Core" },
  { id: "core-torch", label: "LED torch + extra batteries (or hand-crank torch)", category: "Core" },
  { id: "core-powerbank", label: "Fully charged power bank(s) matching your calculated mAh + phone cables", category: "Core" },
  { id: "core-whistle", label: "Loud rescue whistle (to call rescuers if trapped) + small mirror", category: "Core" },
  { id: "core-cash", label: "Small-denomination cash (ATMs and UPI stop working without network/power)", category: "Core" },
  { id: "water-bleach", label: "Plain unscented 5% liquid bleach/chlorine + medicine dropper", category: "Water & Health" },
  { id: "water-cloth", label: "Clean cotton cloth for straining mud out of dirty water", category: "Water & Health" },
  { id: "water-ors", label: "ORS packets + 7-day supply of daily medicines", category: "Water & Health" },
  { id: "water-firstaid", label: "Basic first-aid kit: gauze, antiseptic, tape, bandages, scissors", category: "Water & Health" },
];

const SCENARIO_GOBAG_ITEMS: Record<DisasterScenario, ChecklistItem[]> = {
  flood: [
    { id: "flood-drybag", label: "Waterproof dry-bag or heavy-duty sealed garbage liners", category: "Scenario" },
    { id: "flood-boots", label: "Closed-toe rubber boots & long stick (probe submerged hazards)", category: "Scenario" },
    { id: "flood-life", label: "Inflatable tube / empty sealed plastic jerrycans (improvised float)", category: "Scenario" },
    { id: "flood-repellent", label: "Mosquito repellent & waterproof antiseptic wound barrier", category: "Scenario" },
  ],
  cyclone: [
    { id: "cyclone-radio", label: "Battery/solar AM-FM radio for IMD cyclone advisories", category: "Scenario" },
    { id: "cyclone-rope", label: "Nylon utility rope (10 m) & heavy-duty tarpaulin sheet", category: "Scenario" },
    { id: "cyclone-tape", label: "Duct tape & multi-tool for emergency shutter/roof bracing", category: "Scenario" },
    { id: "cyclone-food", label: "No-cook energy rations (roasted chana, jaggery, biscuits)", category: "Scenario" },
  ],
  earthquake: [
    { id: "eq-helmet", label: "Sturdy shoes & protective helmet/hard cap near bedside", category: "Scenario" },
    { id: "eq-mask", label: "N95/FFP2 dust masks & protective goggles (concrete/silica dust)", category: "Scenario" },
    { id: "eq-gloves", label: "Thick leather/work gloves for clearing sharp rubble safely", category: "Scenario" },
    { id: "eq-wrench", label: "Adjustable wrench to shut off damaged gas/water mains", category: "Scenario" },
  ],
  heatwave: [
    { id: "heat-hat", label: "Wide-brim breathable hat, umbrella & light cotton scarf/gamcha", category: "Scenario" },
    { id: "heat-cool", label: "Instant cold packs / wet cooling towel for neck & armpits", category: "Scenario" },
    { id: "heat-electrolyte", label: "Extra ORS, glucose powder & insulated water flask", category: "Scenario" },
    { id: "heat-sun", label: "Broad-spectrum sunscreen & UV sunglasses", category: "Scenario" },
  ],
};

export function getChecklistForScenario(scenario: DisasterScenario): ChecklistItem[] {
  return [...CORE_GOBAG_ITEMS, ...SCENARIO_GOBAG_ITEMS[scenario]];
}
