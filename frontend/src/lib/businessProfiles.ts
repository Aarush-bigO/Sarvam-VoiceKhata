export type BusinessProfileId = "kirana" | "medical" | "cafe" | "clinic" | "b2b";

export interface BusinessProfile {
  id: BusinessProfileId;
  shortLabel: string;
  label: string;
  sampleName: string;
  sampleUpi: string;
  whisper: string;
  prompts: string[];
}

export const BUSINESS_PROFILES: BusinessProfile[] = [
  {
    id: "kirana",
    shortLabel: "Retail",
    label: "Retail & General Store",
    sampleName: "Asha Retail & General Store",
    sampleUpi: "asharetail@upi",
    whisper: "Speak freely.",
    prompts: [
      "Amit 500 udhaar",
      "Total sales today",
      "Who owes me money?",
      "Sold 1000 rice via GPay",
      "How much GST do I owe?",
      "Wheat rate in mandi?",
      "Any fraud or anomaly alerts?",
      "Verify IFSC SBIN0000691",
    ],
  },
  {
    id: "medical",
    shortLabel: "Medical",
    label: "Pharmacy & Medical",
    sampleName: "Asha Medicos & Pharmacy",
    sampleUpi: "ashamedicos@upi",
    whisper: "Speak your pharmacy desk.",
    prompts: [
      "Verma 850 medicines udhaar",
      "Sold 1420 prescription bill via UPI",
      "Expense 6200 distributor restock",
      "How much GST do I owe?",
      "Who owes me money?",
      "30 day cashflow forecast?",
      "Any fraud or anomaly alerts?",
      "What schemes can I apply for?",
    ],
  },
  {
    id: "cafe",
    shortLabel: "Cafe",
    label: "Cafe, Bakery & Food",
    sampleName: "Chai & Crumb Cafe",
    sampleUpi: "chaiandcrumb@upi",
    whisper: "Speak your cafe register.",
    prompts: [
      "Sold 2450 table 4 via UPI",
      "Expense 1800 milk and coffee beans",
      "Mehta catering 4000 udhaar",
      "Total sales today",
      "How much GST do I owe?",
      "30 day cashflow forecast?",
      "Best collection strategy for overdue udhaar?",
      "Any fraud or anomaly alerts?",
    ],
  },
  {
    id: "clinic",
    shortLabel: "Clinic",
    label: "Salon, Clinic & Coaching",
    sampleName: "Kiran Care Clinic & Studio",
    sampleUpi: "kirancare@upi",
    whisper: "Speak your front desk.",
    prompts: [
      "Rohan 1500 consultation via GPay",
      "Priya 3000 monthly package udhaar",
      "Expense 2200 studio supplies",
      "Who owes me money?",
      "Total sales today",
      "Best collection strategy for overdue udhaar?",
      "30 day cashflow forecast?",
      "Any fraud or anomaly alerts?",
    ],
  },
  {
    id: "b2b",
    shortLabel: "B2B",
    label: "Traders, Tech & Freelance",
    sampleName: "Nova Works & Trading Co.",
    sampleUpi: "novaworks@upi",
    whisper: "Speak your invoices.",
    prompts: [
      "Acme Corp 25000 retainer udhaar",
      "Received 18000 design invoice via UPI",
      "Expense 4500 cloud hosting bill",
      "How much GST do I owe?",
      "Verify IFSC SBIN0000691",
      "30 day cashflow forecast?",
      "Who owes me money?",
      "What schemes can I apply for?",
    ],
  },
];

export const DEFAULT_BUSINESS_PROFILE = BUSINESS_PROFILES[0];
export const BUSINESS_PROFILE_STORAGE_KEY = "voicekhata_business_profile";

export function getBusinessProfile(id: string | null | undefined): BusinessProfile {
  return BUSINESS_PROFILES.find((p) => p.id === id) || DEFAULT_BUSINESS_PROFILE;
}
