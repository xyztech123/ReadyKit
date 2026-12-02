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
    hi: {
      title: "बिजली का झटका (करंट)",
      summary:
        "टूटे बिजली के तार या गीली वायरिंग से करंट लगना। दिल की धड़कन रुकना और गहरे जलन के घाव सबसे बड़ा खतरा हैं।",
      doSteps: [
        "पीड़ित को छूने से पहले मेन स्विच या एमसीबी से बिजली बंद करें।",
        "अगर बिजली बंद करना संभव न हो, तो सूखी लकड़ी, प्लास्टिक की कुर्सी या रबर सोल के जूतों की मदद से पीड़ित को तार से दूर हटाएं।",
        "तुरंत आपातकालीन नंबर 112 या 108 पर कॉल करें।",
        "सांस और नब्ज जांचें। अगर सांस नहीं चल रही हो और प्रशिक्षण हो, तो सीपीआर शुरू करें।",
        "जले हुए हिस्से को साफ और सूखे कपड़े या पट्टी से ढकें। बर्फ या कोई क्रीम न लगाएं।",
        "मदद आने तक पीड़ित को सीधा लिटाकर कंबल या चादर से हल्का ढक कर रखें।",
      ],
      dontSteps: [
        "करंट लगे हुए व्यक्ति को कभी भी सीधे हाथों से न छुएं।",
        "बिजली के तार से अलग करने के लिए कभी भी लोहे, धातु या गीले कपड़े का उपयोग न करें।",
        "गिरने से रीढ़ की हड्डी में चोट हो सकती है, इसलिए बिना ज़रूरत पीड़ित को न हिलाएं।",
        "बिजली से जले घाव पर कभी भी पानी, मक्खन या क्रीम न लगाएं।",
      ],
    },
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
    hi: {
      title: "लू लगना (हीटस्ट्रोक)",
      summary:
        "शरीर का तापमान 40 डिग्री सेल्सियस से ऊपर पहुंच जाना और चक्कर या बेहोशी आना। तुरंत ठंडा न करने पर जानलेवा हो सकता है।",
      doSteps: [
        "व्यक्ति को तुरंत छाया या किसी ठंडे कमरे में ले जाएं।",
        "शरीर से अतिरिक्त या तंग कपड़े हटा दें ताकि गर्मी बाहर निकल सके।",
        "गर्दन, बगल और कमर के पास ठंडा गीला कपड़ा रखें या सामान्य ठंडा पानी डालें।",
        "व्यक्ति को लगातार पंखे या किसी कपड़े से हवा करते रहें।",
        "अगर व्यक्ति होश में है और निगल सकता है, तो थोड़ा-थोड़ा ठंडा पानी या ओआरएस पिलाएं।",
        "तुरंत 112 या 108 पर कॉल करें — हीटस्ट्रोक में अस्पताल का इलाज ज़रूरी है।",
      ],
      dontSteps: [
        "व्यक्ति को कभी भी चाय, कॉफी, शराब या बहुत बर्फीला पानी न पिलाएं।",
        "बेहोश व्यक्ति को कभी भी पानी के टब में न डुबोएं — डूबने का खतरा रहता है।",
        "बोलने में लड़खड़ाहट, भ्रम या बेहोशी को कभी नजरअंदाज न करें।",
        "एम्बुलेंस के इंतजार में शरीर ठंडा करना न रोकें — ठंडा करने का काम तुरंत शुरू करें।",
      ],
    },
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
    hi: {
      title: "सांप का काटना",
      summary:
        "जहरीले सांप के काटने पर अंग को स्थिर रखना और तुरंत अस्पताल से एंटी-वेनम लगवाना ज़रूरी है। झाड़-फूंक या गलत घरेलू उपायों से समय बर्बाद न करें।",
      doSteps: [
        "पीड़ित को शांत रखें और बिल्कुल हिलने-डुलने न दें — चलने-फिरने से जहर तेजी से फैलता है।",
        "जिस हाथ या पैर में काटा है, उसे लकड़ी की खपच्ची और कपड़े से सहारा देकर स्थिर कर दें।",
        "सूजन आने से पहले घाव के पास की अंगूठी, घड़ी, चूड़ी या तंग कपड़े उतार दें।",
        "सांप काटने का सही समय और सांप का रंग व आकार नोट करें ताकि डॉक्टर को बता सकें।",
        "पीड़ित को जल्द से जल्द ऐसे अस्पताल ले जाएं जहां एंटी-वेनम इंजेक्शन उपलब्ध हो।",
        "यदि क्रेप पट्टी उपलब्ध हो तो हल्के दबाव के साथ लपेटें, लेकिन खून का बहाव न रोकें।",
      ],
      dontSteps: [
        "काटे हुए स्थान पर कभी भी चीरा न लगाएं और मुंह से जहर चूसने की कोशिश न करें।",
        "अंग को रस्सी या कपड़े से कसकर कभी न बांधें — इससे अंग खराब हो सकता है।",
        "घाव पर कभी भी बर्फ, बिजली का झटका, मिट्टी या जड़ी-बूटी का लेप न लगाएं।",
        "दर्द के लिए एस्पिरिन या आइबुप्रोफेन न दें — इससे खून बहने का खतरा बढ़ता है।",
        "सांप को पकड़ने या मारने की कोशिश न करें; सुरक्षित दूरी से ही फोटो लें।",
      ],
    },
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
    hi: {
      title: "बाढ़ के पानी से घाव और संक्रमण",
      summary:
        "बाढ़ के गंदे पानी के संपर्क में आए खुले घावों में टिटनेस और गंभीर बैक्टीरियल संक्रमण का खतरा बहुत अधिक होता है।",
      doSteps: [
        "घाव को साफ या उबालकर ठंडे किए हुए पानी और साबुन से कम से कम 5 मिनट तक अच्छी तरह धोएं।",
        "अगर घाव में मिट्टी या कचरा फंसा हो तो साफ चिमटी या कपड़े से धीरे से निकाल दें।",
        "उपलब्ध होने पर पोविडोन-आयोडीन या कोई एंटीसेप्टिक घोल लगाएं।",
        "घाव को साफ और सूखी पट्टी से ढकें। पट्टी गीली या गंदी होने पर हर 12 घंटे में बदलें।",
        "संक्रमण के संकेतों पर ध्यान दें: बढ़ती लालिमा, सूजन, मवाद या बुखार।",
        "अगर घाव गहरा या गंदा हो, तो टिटनेस का इंजेक्शन लगवाने के लिए डॉक्टर से मिलें।",
      ],
      dontSteps: [
        "बाढ़ के पानी से भीगे घाव को कभी भी बिना धोए और खुला न छोड़ें।",
        "घाव साफ करने के लिए कभी भी बाढ़ या नाली के पानी का इस्तेमाल न करें।",
        "खुले घाव पर कभी भी मिट्टी, राख, गोबर या हल्दी का लेप न लगाएं।",
        "बुखार, ठंड लगना या घाव से लाल धारियां दिखने को कभी नजरअंदाज न करें।",
      ],
    },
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
    hi: {
      title: "गले में कुछ अटकना (दम घुटना)",
      summary:
        "सांस की नली बंद होने से व्यक्ति बोल, खांस या सांस नहीं ले पाता। ऑक्सीजन रुकने पर 4 मिनट में दिमाग को नुकसान हो सकता है।",
      doSteps: [
        "तुरंत पूछें: 'क्या गले में कुछ अटका है?' अगर वे बोल या खांस न पाएं तो तुरंत मदद करें।",
        "व्यक्ति के पीछे खड़े हों और संतुलन के लिए एक पैर आगे रखें।",
        "नाभि से ठीक ऊपर मुट्ठी रखें, दूसरे हाथ से पकड़ें और अंदर व ऊपर की ओर झटके से दबाव (हेमलिच पैंतरा) दें।",
        "जब तक फंसी हुई चीज़ बाहर न निकल जाए, तब तक दबाव दोहराते रहें।",
        "अगर व्यक्ति बेहोश हो जाए तो जमीन पर लिटाकर 112 पर कॉल करें और सीपीआर शुरू करें।",
        "एक साल से छोटे शिशु के लिए पीठ पर 5 हल्के थपथपे और छाती पर दो उंगलियों से 5 दबाव बारी-बारी दें।",
      ],
      dontSteps: [
        "गले में बिना देखे उंगली न डालें — इससे फंसी चीज़ और अंदर जा सकती है।",
        "किसी भी दम घुटते व्यक्ति को पानी या खाना पीने के लिए न दें।",
        "सीधे खड़े वयस्क व्यक्ति की पीठ पर जोर से न मारें।",
        "पीड़ित व्यक्ति को अकेला न छोड़ें जब तक सांस की नली पूरी तरह साफ न हो जाए।",
      ],
    },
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
    hi: {
      title: "मलबे में दबना (भूकंप)",
      summary:
        "भूकंप के बाद मलबे में फंसने पर धूल से बचाव और सुरक्षित तरीके से बाहर निकलना ज़रूरी है। लंबे समय तक दबे अंग को बिना डॉक्टर के अचानक न खींचें।",
      doSteps: [
        "सीमेंट की धूल सांस में जाने से रोकने के लिए मुंह और नाक को कपड़े या रुमाल से ढक लें।",
        "फंसे होने पर बचावकर्मियों को संकेत देने के लिए पाइप या दीवार पर थपथपाएं या सीटी बजाएं।",
        "अपनी ऊर्जा बचाएं — लगातार न चिल्लाएं, केवल बचाव दल की आवाज सुनने पर ही पुकारें।",
        "अगर हिलना सुरक्षित हो तो मजबूत मेज या बीम के नीचे सुरक्षित जगह पर आएं।",
        "बचावकर्ता सावधानी से मलबा एक-एक टुकड़ा करके हटाएं।",
        "अगर कोई अंग एक घंटे से ज्यादा समय से दबा हो, तो मेडिकल टीम की मौजूदगी में ही दबाव हटाएं।",
      ],
      dontSteps: [
        "कभी भी माचिस या लाइटर न जलाएं — टूटी गैस पाइपलाइन से गैस लीक हो सकती है।",
        "आसपास का सहारा देखे बिना कोई भारी बीम या स्लैब अचानक न हटाएं।",
        "एक घंटे से ज्यादा दबे हुए अंग को बिना डॉक्टर की देखरेख के झटके से न खींचें।",
        "बाहर निकलने के बाद सामान लेने के लिए क्षतिग्रस्त इमारत में दोबारा न जाएं।",
      ],
    },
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
    hi: {
      title: "बेहोशी / सांस न चलना (सीपीआर)",
      summary:
        "व्यक्ति कोई प्रतिक्रिया नहीं दे रहा और सामान्य सांस नहीं ले रहा। एम्बुलेंस आने तक तुरंत छाती दबाना (सीपीआर) दिमाग तक ऑक्सीजन पहुंचाता है।",
      doSteps: [
        "कंधे को हल्के से हिलाएं और जोर से पूछें 'क्या आप ठीक हैं?'",
        "10 सेकंड तक छाती को ध्यान से देखें कि सामान्य सांस चल रही है या नहीं।",
        "तुरंत स्पीकरफोन पर 112 या 108 पर कॉल करें ताकि एम्बुलेंस रवाना हो सके।",
        "छाती के ठीक बीच में एक हथेली रखें, दूसरा हाथ ऊपर लॉक करें और 100 से 120 बार प्रति मिनट की गति से जोरदार और तेज दबाएं।",
        "हर दबाव के बाद छाती को पूरा ऊपर आने दें और मदद आने तक लगातार जारी रखें।",
        "अगर व्यक्ति अपने आप सांस लेने लगे, तो उसे धीरे से करवट की स्थिति में लिटा दें।",
      ],
      dontSteps: [
        "बेहोश व्यक्ति के मुंह में कभी भी पानी, चाय या कोई तरल पदार्थ न डालें।",
        "सीधे लेटे व्यक्ति के सिर के नीचे कभी तकिया न रखें।",
        "एक बार सीपीआर शुरू करने के बाद बीच में बार-बार रुककर समय न गंवाएं।",
        "चेहरे पर थप्पड़ मारने या पानी के छींटे मारने में समय बर्बाद न करें।",
      ],
    },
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
    hi: {
      title: "हड्डी टूटना (फ्रैक्चर)",
      summary:
        "गिरने या चोट लगने से हड्डी टूटने की आशंका। टूटे अंग को पूरी तरह स्थिर रखने से नसों और मांसपेशियों को और नुकसान नहीं होता।",
      doSteps: [
        "घायल व्यक्ति को शांत रखें और टूटे हुए हाथ या पैर को बिल्कुल न हिलाने दें।",
        "मुड़े अखबार, गत्ते या लकड़ी की पट्टी (खपच्ची) से चोट के ऊपर और नीचे सहारा दें।",
        "साफ कपड़े की पट्टियों से टूटे हिस्से के ऊपर और नीचे हल्के से बांधें।",
        "सूजन कम करने के लिए कपड़े में लपेटी बर्फ से 15 मिनट तक सिकाई करें।",
        "अगर हड्डी त्वचा से बाहर दिख रही हो तो साफ कपड़े से हल्का ढकें और तुरंत 108 पर कॉल करें।",
      ],
      dontSteps: [
        "टूटी हुई हड्डी को कभी भी खींचकर सीधा करने या अंदर दबाने की कोशिश न करें।",
        "सूजे हुए हिस्से की कभी मालिश न करें।",
        "पट्टी इतनी कसकर न बांधें कि उंगलियां नीली या ठंडी पड़ जाएं।",
        "गर्दन, पीठ या कूल्हे की चोट वाले व्यक्ति को जब तक आग या गिरने का खतरा न हो, बिल्कुल न हिलाएं।",
      ],
    },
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
    hi: {
      title: "गैस रिसाव / धुएं में दम घुटना",
      summary:
        "रसोई गैस रिसाव या घने धुएं में ऑक्सीजन तेजी से कम होती है और एक छोटी चिंगारी भी धमाका कर सकती है।",
      doSteps: [
        "सभी लोगों को तुरंत खुली और ताजी हवा में बाहर निकालें।",
        "बाहर निकलते समय सभी दरवाजे और खिड़कियां पूरी तरह खोल दें ताकि गैस बाहर निकल सके।",
        "अगर सुरक्षित हो तो एलपीजी सिलेंडर का रेगुलेटर नॉब बंद कर दें।",
        "घने धुएं से निकलते समय नाक और मुंह पर गीला कपड़ा रखें और जमीन के पास झुककर बाहर आएं।",
        "खुले में सुरक्षित दूरी पर आकर 101 या 112 पर कॉल करें।",
      ],
      dontSteps: [
        "गैस से भरे कमरे में कभी भी लाइट, पंखे या घंटी का स्विच ऑन या ऑफ न करें — चिंगारी से आग लग सकती है।",
        "गैस रिसाव जांचने के लिए कभी भी माचिस, लाइटर या मोमबत्ती न जलाएं।",
        "तेज गैस गंध वाले कमरे के अंदर मोबाइल फोन का इस्तेमाल न करें।",
        "सामान बचाने के लिए धुएं से भरी इमारत में दोबारा कभी न घुसें।",
      ],
    },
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
    hi: {
      title: "दिल का दौरा / अचानक सीने में दर्द",
      summary:
        "सीने में जकड़न, भारी दर्द, ठंडा पसीना या बांह व जबड़े तक फैलता दर्द। तुरंत आराम और एम्बुलेंस बुलाना जान बचाता है।",
      doSteps: [
        "व्यक्ति का सारा काम तुरंत रोक दें और उन्हें पीठ के सहारे आधी बैठी अवस्था में आराम से बैठाएं।",
        "दर्द अपने आप ठीक होने का इंतजार न करें — तुरंत 108 या 112 पर एम्बुलेंस बुलाएं।",
        "गले के बटन, टाई, बेल्ट और तंग कपड़े ढीले कर दें ताकि सांस लेने में आसानी हो।",
        "व्यक्ति को शांत रखें, हौसला दें और उनके चारों ओर भीड़ न लगने दें।",
        "अगर डॉक्टर ने दिल की कोई आपातकालीन दवा लिखी हो, तो एम्बुलेंस आने तक उसकी मदद करें।",
      ],
      dontSteps: [
        "व्यक्ति को कभी भी पैदल चलने, सीढ़ियां चढ़ने या खुद गाड़ी चलाकर अस्पताल जाने न दें।",
        "पसीना, चक्कर या सांस फूलने के साथ सीने के दर्द को गैस समझकर नजरअंदाज न करें।",
        "सीने में दर्द के समय भारी खाना, चाय या कॉफी न दें।",
        "व्यक्ति को एक मिनट के लिए भी अकेला न छोड़ें — बेहोश होने पर तुरंत सीपीआर के लिए तैयार रहें।",
      ],
    },
  },
];
