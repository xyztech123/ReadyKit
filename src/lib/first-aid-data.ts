import type { FirstAidTopic } from "@/types/aapda";

export const FIRST_AID_TOPICS: FirstAidTopic[] = [
  {
    id: "electric-shock",
    title: "Electric Shock",
    shortTag: "HIGH VOLTAGE",
    severityLabel: "Critical",
    summary:
      "Electrocution from downed power lines or flooded wiring. Cardiac arrest and deep burns are the primary lethal risks.",
    doSteps: [
      "Shut off the power source at the mains or circuit breaker BEFORE touching the victim.",
      "If you cannot cut power, use a DRY non-conductive object (wooden stick, plastic chair, rubber-soled shoes) to push the victim away from the source.",
      "Call emergency services (112 / local emergency number) immediately.",
      "Check for breathing and pulse. If absent, begin CPR (30 chest compressions to 2 rescue breaths) if trained.",
      "Treat visible burns by covering with a clean, dry, sterile dressing. Do not apply ice or ointments.",
      "Keep the victim lying flat and warm (cover with a blanket) to manage shock until help arrives.",
    ],
    dontSteps: [
      "NEVER touch the victim while they are still in contact with the electrical source.",
      "NEVER use metal, wet cloth, or bare hands to separate victim from live wire.",
      "NEVER move the victim unnecessarily — spinal injury may be present from muscle spasm or fall.",
      "NEVER apply water, creams, or butter on electrical burns.",
    ],
  },
  {
    id: "heatstroke",
    title: "Heatstroke",
    shortTag: "CORE TEMP > 40 °C",
    severityLabel: "Critical",
    summary:
      "Core body temperature exceeds 40 °C (104 °F) with central nervous system dysfunction. Can be fatal within minutes if untreated.",
    doSteps: [
      "Move the person immediately to the nearest shade or cool indoor area.",
      "Remove excess clothing to maximise heat dissipation from skin surface.",
      "Cool rapidly: apply cold wet cloths or pour cool (not ice-cold) water on the neck, armpits, and groin where large blood vessels run close to skin.",
      "Fan the person continuously to accelerate evaporative cooling.",
      "If conscious and able to swallow, give small sips of cool water or ORS solution.",
      "Call emergency medical services (112) — heatstroke requires hospital-level IV rehydration and monitoring.",
    ],
    dontSteps: [
      "NEVER give the person alcohol, caffeinated drinks, or very cold ice water (may cause stomach cramps or shock).",
      "NEVER immerse an unconscious person in water — drowning risk.",
      "NEVER ignore confusion, slurred speech, or loss of consciousness — these indicate severe neurological emergency.",
      "NEVER delay cooling to wait for an ambulance — begin cooling immediately.",
    ],
  },
  {
    id: "snakebite",
    title: "Snakebite",
    shortTag: "ENVENOMATION RISK",
    severityLabel: "Critical",
    summary:
      "Venomous snakebites require rapid immobilisation and hospital anti-venom. Most traditional remedies are harmful and waste critical time.",
    doSteps: [
      "Keep the victim calm and still. Restrict all movement — venom spreads faster with physical activity and elevated heart rate.",
      "Immobilise the bitten limb with a makeshift splint (stick + cloth), keeping it at or slightly below heart level.",
      "Remove rings, watches, and tight clothing near the bite before swelling begins.",
      "Note the time of the bite and any description of the snake (colour, pattern, size) for medical staff.",
      "Transport the victim to the nearest hospital with anti-venom capability as quickly as possible.",
      "If available, apply a pressure immobilisation bandage (firm crepe wrap over the bite and entire limb) — NOT a tourniquet.",
    ],
    dontSteps: [
      "NEVER cut the wound, attempt to suck out venom, or apply suction devices.",
      "NEVER apply a tourniquet — cutting off blood flow causes tissue death.",
      "NEVER apply ice, electric shock, or herbal pastes to the bite site.",
      "NEVER give aspirin or ibuprofen (increases bleeding). Paracetamol is acceptable for pain.",
      "NEVER try to catch or kill the snake — take a distant photo only if safe.",
    ],
  },
  {
    id: "floodwater-wound",
    title: "Floodwater Wound / Contamination",
    shortTag: "INFECTION HAZARD",
    severityLabel: "High",
    summary:
      "Open wounds exposed to floodwater are at extreme risk of bacterial infection (including tetanus and leptospirosis) from sewage, animal waste, and chemical contaminants.",
    doSteps: [
      "Wash the wound thoroughly with clean (purified/boiled) water and soap for at least 5 minutes.",
      "Remove any visible debris, mud, or foreign material with clean tweezers if available.",
      "Apply antiseptic solution (povidone-iodine or chlorhexidine) if available.",
      "Cover with a clean, dry, sterile dressing. Change the dressing at least every 12 hours or whenever it becomes wet or soiled.",
      "Watch closely for signs of infection: increasing redness, swelling, warmth, pus, red streaks, or fever.",
      "Seek medical attention for tetanus booster if the wound is deep, dirty, or the victim's tetanus vaccination is not up to date.",
    ],
    dontSteps: [
      "NEVER leave a floodwater-exposed wound uncovered or un-cleaned — infection onset can be rapid.",
      "NEVER use floodwater to rinse wounds, even if it appears clear.",
      "NEVER apply mud, ash, turmeric paste, or other folk remedies to open wounds.",
      "NEVER ignore fever, chills, or red streaks radiating from the wound — these indicate spreading infection requiring antibiotics.",
    ],
  },
  {
    id: "choking",
    title: "Choking",
    shortTag: "AIRWAY BLOCKED",
    severityLabel: "Critical",
    summary:
      "Complete or severe partial airway obstruction. The person cannot breathe, speak, or cough effectively. Brain damage begins within 4 minutes without oxygen.",
    doSteps: [
      "Ask: 'Are you choking? Can you cough?' If they cannot speak, cough, or breathe — act immediately.",
      "Stand behind the person. Place one foot between their feet for stability.",
      "Perform abdominal thrusts (Heimlich manoeuvre): make a fist, place it just above the navel, grasp with the other hand, and thrust sharply inward and upward.",
      "Repeat thrusts until the object is expelled or the person becomes unconscious.",
      "If the person becomes unconscious: lower them to the ground, call 112, and begin CPR — check the mouth for visible objects before each rescue breath.",
      "For infants (<1 year): alternate 5 back blows (heel of hand between shoulder blades, face down on forearm) with 5 chest thrusts (two fingers on breastbone).",
    ],
    dontSteps: [
      "NEVER perform blind finger sweeps — you may push the object deeper into the airway.",
      "NEVER slap a choking person on the back while they are upright (use Heimlich thrusts instead for adults and children over 1 year).",
      "NEVER give water or food to someone who is actively choking.",
      "NEVER leave a choking person alone — stay and assist continuously until the airway is cleared or help arrives.",
    ],
  },
  {
    id: "trapped-debris",
    title: "Trapped Under Debris (Earthquake)",
    shortTag: "STRUCTURAL COLLAPSE",
    severityLabel: "Critical",
    summary:
      "Post-earthquake entrapment under rubble. Crush syndrome from prolonged compression can cause fatal kidney failure upon rescue if mishandled.",
    doSteps: [
      "Cover your mouth and nose with cloth to avoid inhaling concrete dust and silica particles.",
      "If trapped: tap on pipes or hard surfaces at regular intervals to signal rescuers. Use a whistle if you have one.",
      "Conserve energy — do not shout continuously (dust inhalation risk). Shout only when you hear rescuers nearby.",
      "If you can move: carefully check for stable overhead cover (doorframe, heavy table, beam) before repositioning.",
      "Rescuers: approach collapsed structures cautiously. Remove debris piece by piece — do NOT pull victims out quickly if limbs have been crushed for more than 1 hour.",
      "If a limb was crushed for extended time: keep the victim hydrated (if conscious) and get medical help BEFORE releasing the compression (crush syndrome risk).",
    ],
    dontSteps: [
      "NEVER light a match or lighter — ruptured gas lines may be leaking invisibly.",
      "NEVER move heavy structural elements without stabilising the surrounding debris first (secondary collapse risk).",
      "NEVER rapidly free a limb that has been compressed for over 1 hour without medical supervision — sudden release can flood the bloodstream with toxins (crush syndrome).",
      "NEVER re-enter a structurally damaged building after evacuating, even to retrieve belongings — aftershocks can trigger secondary collapse.",
    ],
  },
  {
    id: "unconscious-cpr",
    title: "Unconscious / Not Breathing (CPR)",
    shortTag: "CARDIAC ARREST",
    severityLabel: "Critical",
    summary:
      "Person is unresponsive and not breathing normally. Immediate chest compressions keep oxygen flowing to the brain until ambulance arrival.",
    doSteps: [
      "Tap their shoulders firmly and shout 'Are you okay?' to check for any response.",
      "Look at the chest for 10 seconds to see if they are breathing normally.",
      "Call 112 or 108 immediately on speakerphone so medical help is on the way.",
      "Place the heel of one hand on the center of the chest, lock your other hand on top, and push hard and fast at 100 to 120 pushes per minute (about 5 cm deep).",
      "Let the chest rise completely after every push and continue without stopping until help arrives or the person breathes normally.",
      "If they start breathing normally on their own, roll them gently onto their side (recovery position) to keep the airway clear.",
    ],
    dontSteps: [
      "NEVER give water, tea, or any liquid to an unconscious person — it can block the airway.",
      "NEVER place a pillow under their head while they are flat on their back.",
      "NEVER stop chest compressions to wait or check too often once CPR has started.",
      "NEVER slap the face or splash water to wake someone who is not breathing.",
    ],
  },
  {
    id: "broken-bone",
    title: "Broken Bone (Fracture)",
    shortTag: "ORTHOPEDIC INJURY",
    severityLabel: "Urgent",
    summary:
      "Suspected limb fracture after a fall or impact. Keeping the bone completely still prevents nerve, muscle, and blood-vessel damage.",
    doSteps: [
      "Keep the injured person completely still and tell them not to move the broken limb.",
      "Support the injured arm or leg above and below the fracture using a rolled newspaper, cardboard, or wooden plank as a simple splint.",
      "Tie the splint gently with clean cloth strips above and below the break (never directly over the painful spot).",
      "Apply a cold pack or ice wrapped in a cloth for 15 minutes to reduce swelling.",
      "If a bone has pierced the skin, cover the wound lightly with a clean sterile cloth and call 108.",
    ],
    dontSteps: [
      "NEVER try to pull, straighten, or push a broken bone back into place.",
      "NEVER massage or rub the swollen area.",
      "NEVER tie bandages too tightly — check that fingers or toes stay warm and pink.",
      "NEVER move a person with suspected neck, back, or hip injury unless they are in immediate fire or collapse danger.",
    ],
  },
  {
    id: "gas-smoke",
    title: "Gas Leak / Smoke Breathing",
    shortTag: "TOXIC INHALATION",
    severityLabel: "Critical",
    summary:
      "LPG gas leak or heavy smoke inhalation. Oxygen drops rapidly indoors and even a tiny electrical spark can ignite trapped gas.",
    doSteps: [
      "Move everyone out into open fresh air immediately.",
      "Open all doors and windows wide from the outside or as you exit to clear trapped gas.",
      "If safe to reach, turn off the LPG cylinder regulator knob firmly.",
      "Cover your nose and mouth with a wet cloth and stay low near the floor if escaping thick smoke.",
      "Call 101 (Fire) or 112 from a safe distance outdoors; seek medical help if anyone feels dizzy or coughs heavily.",
    ],
    dontSteps: [
      "NEVER switch ON or switch OFF any electrical light, fan, or bell inside a gas-filled room — a tiny spark can cause an explosion.",
      "NEVER light a match, lighter, candle, or stove to check for leaks.",
      "NEVER use a mobile phone inside a room filled with strong gas smell — step outside first.",
      "NEVER re-enter a smoke-filled building to save belongings.",
    ],
  },
  {
    id: "chest-pain",
    title: "Heart Attack / Sudden Chest Pain",
    shortTag: "CARDIAC EMERGENCY",
    severityLabel: "Critical",
    summary:
      "Tightness, crushing chest pain, cold sweat, or pain spreading to the arm, jaw, or back. Fast rest and ambulance transport save heart muscle.",
    doSteps: [
      "Make the person stop all activity immediately and sit comfortably in a half-upright position (knees slightly bent, back supported).",
      "Call 108 or 112 right away — do not wait to see if the pain goes away on its own.",
      "Loosen tight collars, ties, belts, or clothing so breathing stays easy.",
      "Keep the person calm, reassure them, and ensure fresh air around them without crowding.",
      "If the person carries prescribed heart medicine (like nitroglycerin) or has no aspirin allergy, help them follow their doctor's emergency plan while waiting for the ambulance.",
    ],
    dontSteps: [
      "NEVER let the person walk, climb stairs, or drive themselves to the hospital.",
      "NEVER ignore chest pain thinking it is just gas or acidity if accompanied by sweating, dizziness, or breathlessness.",
      "NEVER give heavy food, tea, or coffee during suspected chest pain.",
      "NEVER leave the person unattended even for a minute — be ready to start CPR if they collapse.",
    ],
  },
];
