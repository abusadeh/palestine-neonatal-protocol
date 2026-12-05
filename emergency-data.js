"use strict";

/**
 * The Emergency cards.
 *
 * `page` is the PDF page the card's button opens and `anchor` is text printed on that page.
 * The numbers come from where that text is, not from the book's table of contents, and
 * tests/site.test.js fails if they disagree.
 */
const EMERGENCY_CARDS = [
  {
    title: "1. Neonatal Resuscitation (NRP 2020)",
    page: 19,
    anchor: "Effective resuscitation requires anticipation",
    border: "red-border",
    text: "• Golden First Minute: Warm, dry, stimulate, position airway.\n• Apnea or HR < 100: PPV immediately with room air (21% O2).\n• MR. SOPA: Mask adjust, Reposition, Suction, Open mouth, Pressure increase, Alternative airway.\n• HR < 60 after 30s PPV: Start chest compressions (3:1 ratio).\n• Epinephrine 1:10,000 IV: 0.02 mg/kg (0.2 mL/kg) via UVC or IO."
  },
  {
    title: "2. Golden Hour Bundle (<32 Weeks)",
    page: 124,
    anchor: "Bundle of care and Golden hour practices for babies born",
    border: "navy-border",
    text: "• Thermal Care: Polyethylene wrap without drying, radiant warmer, cap.\n• Respiratory: Early CPAP 6-8 cmH2O. Avoid intubation unless apneic.\n• Delayed Cord Clamping: 60 seconds if vigorous.\n• SpO2 Targets: 1 min 60-65%, 5 min 80-85%, 10 min 88-95%."
  },
  {
    title: "3. HIE & Therapeutic Hypothermia",
    page: 290,
    anchor: "Eligibility criteria for therapeutic hypothermia",
    border: "blue-border",
    text: "• Inclusion: ≥36w GA, BW ≥1800g, APGAR ≤5 at 10 min, pH <7.0.\n• Initiate within 6 HOURS of birth.\n• Cool core temp to 33.5°C ± 0.5°C for 72 hours."
  },
  {
    title: "4. Septic Shock & Inotrope Infusions",
    page: 224,
    anchor: "Management of neonatal shock:",
    border: "red-border",
    text: "• Fluid Bolus: 10 mL/kg NS over 20-30 min.\n• Dopamine continuous IV infusion 5-10 mcg/kg/min.\n• Add Dobutamine 5-15 mcg/kg/min for myocardial dysfunction."
  },
  {
    title: "5. Hypoglycemia Emergency Protocol",
    page: 88,
    anchor: "Management of Hypoglycemia:",
    border: "blue-border",
    text: "• Definition: Blood glucose <40 mg/dL (<2.2 mmol/L).\n• Symptomatic / Glucose <25 mg/dL: Give 2 mL/kg D10W bolus IV over 5 min.\n• Continuous Infusion: Maintain D10W IV at 80 mL/kg/day (GIR 5.5 mg/kg/min)."
  }
];

if (typeof module !== "undefined" && module.exports) module.exports = { EMERGENCY_CARDS };
