import { ContextPreset } from "../types";

export const PRESETS: ContextPreset[] = [
  {
    id: "lucky-draw",
    name: "Lucky Draw Form (Non-Compliant)",
    context: "Lucky Draw / Marketing Promotion",
    description: "Collecting full NRIC, address, and date of birth for a simple lucky draw promotion. High risk of PDPA violation.",
    defaultText: `GRAND LUCKY DRAW 2026 - SINGAPORE SHOPPING FESTIVAL
Stand a chance to win a brand new electric vehicle!

Please fill in your exact details to validate your participation:
Full Name: Marcus Tan Boon Keong
NRIC/FIN: S9123456D
Mobile Phone: 91234567
Email Address: marcus.tan@example.com
Home Address: Blk 456 Tampines Street 41, #08-12, Singapore 520456
Date of Birth: 12 April 1991

Consent Box: [X] I agree to receive marketing updates from the organizers and partners.`,
    expectedRisk: "HIGH"
  },
  {
    id: "condo-entry",
    name: "Condo Security Log (Non-Compliant)",
    context: "Visitor Logbook",
    description: "Collecting full NRIC and vehicle number in a public paper visitor logbook. High risk of disclosure and excess collection.",
    defaultText: `SUDDENVALE CONDOMINIUM - VISITOR ENTRY LOGBOOK
Date: 29 June 2026

Please log in before entering the premises:
No. | Time  | Visitor Name        | Full NRIC  | Contact No | Plate No | Unit No | Purpose
-----------------------------------------------------------------------------------------
01  | 08:30 | Ramesh s/o Krishnan | S8834567F  | 87654321   | SJU8844E | #12-04  | Food Delivery
02  | 09:15 | Jessica Low Siew Qi | S9541223A  | 91122334   | SKA1122D | #03-10  | Visit Parent
03  | 10:02 | David Miller        | G2034991X  | 98765432   | -        | #05-01  | Aircon Repair`,
    expectedRisk: "HIGH"
  },
  {
    id: "medical-clinic",
    name: "Clinic Intake (Compliant)",
    context: "Medical Clinic Registration",
    description: "Collecting full NRIC for healthcare registration. Legally compliant and appropriate under Singapore Ministry of Health regulations.",
    defaultText: `HEALTHCARE INTEGRATED MEDICAL GROUP
PATIENT ADMISSION & OUTPATIENT Intake Form

Business Unit: General Medicine Outpatient Clinic
Patient Name: Sarah Elizabeth Lim
Gender: Female
NRIC/FIN Number: T0123456A
Contact Number: 92345678
Date of Birth: 05 September 2001
Emergency Contact: 98765432 (Mother)
Primary Medical Concern: Severe migraine and history of asthma.`,
    expectedRisk: "LOW"
  },
  {
    id: "retail-membership",
    name: "Retail Store Sign-up (Non-Compliant)",
    context: "Retail Membership",
    description: "Collecting NRIC for a fashion loyalty program. Prohibited since alternative verification identifiers (e.g., mobile) are sufficient.",
    defaultText: `ELEGANT WEAR SG - PRESTIGE CLUB APPLICATION
Get a 10% instant voucher code upon successful registration!

Full Name: Chloe Wong Shuting
Mobile Number: 98123456
Email Address: chloewong@example.com
NRIC/FIN: S9533112G
Date of Birth: 24 November 1995

Verification Method Required: Full NRIC is stored for member profile uniqueness check and annual birthday voucher verification.`,
    expectedRisk: "HIGH"
  }
];
