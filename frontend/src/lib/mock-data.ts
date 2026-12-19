// ─── Types ────────────────────────────────────────────────────────────────────

export type TransactionStatus = "APPROVED" | "FLAGGED" | "BLOCKED";

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface Transaction {
  id: string;
  reference: string;
  merchant: string;
  category: string;
  amount: number;
  currency: string;
  riskScore: number;
  riskLevel: RiskLevel;
  status: TransactionStatus;
  timestamp: string;
  location: string;
  cardLast4: string;
  ipAddress: string;
  deviceFingerprint: string;
  riskFactors: string[];
  reviewedBy?: string;
  reviewNote?: string;
}

export interface Alert extends Transaction {
  priority: "URGENT" | "HIGH" | "MEDIUM";
  assignedTo?: string;
  slaDeadline: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function ts(minutesAgo: number) {
  const d = new Date();
  d.setMinutes(d.getMinutes() - minutesAgo);
  return d.toISOString();
}

function riskLevel(score: number): RiskLevel {
  if (score >= 80) return "CRITICAL";
  if (score >= 60) return "HIGH";
  if (score >= 35) return "MEDIUM";
  return "LOW";
}

function sla(hoursFromNow: number) {
  const d = new Date();
  d.setHours(d.getHours() + hoursFromNow);
  return d.toISOString();
}

// ─── Mock Transactions (50 rows) ──────────────────────────────────────────────

export const mockTransactions: Transaction[] = [
  { id: "tx_00001", reference: "TXN-00001", merchant: "ElectroMart Online",    category: "Electronics",    amount: 7500,   currency: "USD", riskScore: 12, riskLevel: riskLevel(12), status: "APPROVED", timestamp: ts(2),   location: "Colombo, LK",   cardLast4: "4821", ipAddress: "192.168.1.10",  deviceFingerprint: "dfp_a1b2c3", riskFactors: [] },
  { id: "tx_00002", reference: "TXN-00002", merchant: "Luxury Watches Inc",    category: "Jewelry",        amount: 450000, currency: "USD", riskScore: 91, riskLevel: riskLevel(91), status: "BLOCKED",  timestamp: ts(5),   location: "Lagos, NG",     cardLast4: "3390", ipAddress: "41.200.3.17",   deviceFingerprint: "dfp_x9y8z7", riskFactors: ["Amount 18× cardholder avg", "New device fingerprint", "High-risk country"] },
  { id: "tx_00003", reference: "TXN-00003", merchant: "Cloud Services LLC",    category: "Software",       amount: 12000,  currency: "USD", riskScore: 47, riskLevel: riskLevel(47), status: "FLAGGED",  timestamp: ts(11),  location: "Singapore, SG", cardLast4: "7712", ipAddress: "103.21.4.88",  deviceFingerprint: "dfp_m3n4o5", riskFactors: ["Unusual time (02:30 AM)", "Different country than usual"] },
  { id: "tx_00004", reference: "TXN-00004", merchant: "Grocery Hub",           category: "Groceries",      amount: 3400,   currency: "USD", riskScore: 8,  riskLevel: riskLevel(8),  status: "APPROVED", timestamp: ts(15),  location: "Colombo, LK",   cardLast4: "4821", ipAddress: "192.168.1.10",  deviceFingerprint: "dfp_a1b2c3", riskFactors: [] },
  { id: "tx_00005", reference: "TXN-00005", merchant: "CryptoXchange",         category: "Crypto",         amount: 320000, currency: "USD", riskScore: 88, riskLevel: riskLevel(88), status: "BLOCKED",  timestamp: ts(20),  location: "Moscow, RU",    cardLast4: "9901", ipAddress: "5.45.207.60",   deviceFingerprint: "dfp_r7s8t9", riskFactors: ["Crypto exchange high risk", "VPN detected", "3rd transaction in 1hr"] },
  { id: "tx_00006", reference: "TXN-00006", merchant: "BookWorld",             category: "Books",          amount: 2100,   currency: "USD", riskScore: 6,  riskLevel: riskLevel(6),  status: "APPROVED", timestamp: ts(30),  location: "Colombo, LK",   cardLast4: "4821", ipAddress: "192.168.1.10",  deviceFingerprint: "dfp_a1b2c3", riskFactors: [] },
  { id: "tx_00007", reference: "TXN-00007", merchant: "FastFood Express",      category: "Food",           amount: 850,    currency: "USD", riskScore: 4,  riskLevel: riskLevel(4),  status: "APPROVED", timestamp: ts(40),  location: "Kandy, LK",     cardLast4: "4821", ipAddress: "192.168.2.5",   deviceFingerprint: "dfp_a1b2c3", riskFactors: [] },
  { id: "tx_00008", reference: "TXN-00008", merchant: "GoldBazaar Online",     category: "Jewelry",        amount: 185000, currency: "USD", riskScore: 76, riskLevel: riskLevel(76), status: "FLAGGED",  timestamp: ts(55),  location: "Dubai, AE",     cardLast4: "3390", ipAddress: "195.28.91.4",   deviceFingerprint: "dfp_d4e5f6", riskFactors: ["High value jewelry", "First purchase at this merchant"] },
  { id: "tx_00009", reference: "TXN-00009", merchant: "AirTickets Pro",        category: "Travel",         amount: 58000,  currency: "USD", riskScore: 33, riskLevel: riskLevel(33), status: "APPROVED", timestamp: ts(70),  location: "Colombo, LK",   cardLast4: "7712", ipAddress: "192.168.1.10",  deviceFingerprint: "dfp_m3n4o5", riskFactors: [] },
  { id: "tx_00010", reference: "TXN-00010", merchant: "ShadowMarket",          category: "Unknown",        amount: 95000,  currency: "USD", riskScore: 97, riskLevel: riskLevel(97), status: "BLOCKED",  timestamp: ts(80),  location: "Minsk, BY",     cardLast4: "9901", ipAddress: "37.214.55.21",  deviceFingerprint: "dfp_u1v2w3", riskFactors: ["Unknown merchant category", "Sanctioned country", "Tor exit node IP"] },
  { id: "tx_00011", reference: "TXN-00011", merchant: "PharmaCare",            category: "Healthcare",     amount: 14500,  currency: "USD", riskScore: 18, riskLevel: riskLevel(18), status: "APPROVED", timestamp: ts(95),  location: "Colombo, LK",   cardLast4: "4821", ipAddress: "192.168.1.10",  deviceFingerprint: "dfp_a1b2c3", riskFactors: [] },
  { id: "tx_00012", reference: "TXN-00012", merchant: "ElectroMart Online",    category: "Electronics",    amount: 180000, currency: "USD", riskScore: 65, riskLevel: riskLevel(65), status: "FLAGGED",  timestamp: ts(110), location: "Colombo, LK",   cardLast4: "4821", ipAddress: "192.168.1.10",  deviceFingerprint: "dfp_a1b2c3", riskFactors: ["Multiple high-value attempts", "3 transactions in 2hrs"] },
  { id: "tx_00013", reference: "TXN-00013", merchant: "FuelStation Plus",      category: "Fuel",           amount: 4200,   currency: "USD", riskScore: 11, riskLevel: riskLevel(11), status: "APPROVED", timestamp: ts(130), location: "Galle, LK",     cardLast4: "7712", ipAddress: "192.168.3.21",  deviceFingerprint: "dfp_m3n4o5", riskFactors: [] },
  { id: "tx_00014", reference: "TXN-00014", merchant: "DiamondRush",           category: "Jewelry",        amount: 720000, currency: "USD", riskScore: 95, riskLevel: riskLevel(95), status: "BLOCKED",  timestamp: ts(150), location: "Panama City, PA",cardLast4: "9901", ipAddress: "186.71.8.200",  deviceFingerprint: "dfp_q2r3s4", riskFactors: ["Extreme high value", "Offshore jurisdiction", "New card enrolled 2hrs ago"] },
  { id: "tx_00015", reference: "TXN-00015", merchant: "Spotify Premium",       category: "Entertainment",  amount: 1500,   currency: "USD", riskScore: 5,  riskLevel: riskLevel(5),  status: "APPROVED", timestamp: ts(165), location: "Colombo, LK",   cardLast4: "4821", ipAddress: "192.168.1.10",  deviceFingerprint: "dfp_a1b2c3", riskFactors: [] },
  { id: "tx_00016", reference: "TXN-00016", merchant: "TechGadgets Direct",    category: "Electronics",    amount: 65000,  currency: "USD", riskScore: 52, riskLevel: riskLevel(52), status: "FLAGGED",  timestamp: ts(180), location: "Colombo, LK",   cardLast4: "3390", ipAddress: "192.168.5.6",   deviceFingerprint: "dfp_b7c8d9", riskFactors: ["Unusual device", "Velocity check failed"] },
  { id: "tx_00017", reference: "TXN-00017", merchant: "SuperMall Retail",      category: "Retail",         amount: 9800,   currency: "USD", riskScore: 14, riskLevel: riskLevel(14), status: "APPROVED", timestamp: ts(200), location: "Colombo, LK",   cardLast4: "4821", ipAddress: "192.168.1.10",  deviceFingerprint: "dfp_a1b2c3", riskFactors: [] },
  { id: "tx_00018", reference: "TXN-00018", merchant: "BetMaster Casino",      category: "Gambling",       amount: 250000, currency: "USD", riskScore: 84, riskLevel: riskLevel(84), status: "BLOCKED",  timestamp: ts(215), location: "Valletta, MT",  cardLast4: "9901", ipAddress: "77.68.43.9",    deviceFingerprint: "dfp_e1f2g3", riskFactors: ["Gambling merchant", "High value", "Multiple foreign IPs"] },
  { id: "tx_00019", reference: "TXN-00019", merchant: "HealthPlus Pharmacy",   category: "Healthcare",     amount: 6700,   currency: "USD", riskScore: 9,  riskLevel: riskLevel(9),  status: "APPROVED", timestamp: ts(230), location: "Colombo, LK",   cardLast4: "7712", ipAddress: "192.168.1.10",  deviceFingerprint: "dfp_m3n4o5", riskFactors: [] },
  { id: "tx_00020", reference: "TXN-00020", merchant: "QuickLoans Online",     category: "Finance",        amount: 500000, currency: "USD", riskScore: 93, riskLevel: riskLevel(93), status: "BLOCKED",  timestamp: ts(245), location: "Accra, GH",     cardLast4: "9901", ipAddress: "154.120.2.1",   deviceFingerprint: "dfp_h4i5j6", riskFactors: ["Loan fraud pattern", "Identity mismatch risk", "High-risk jurisdiction"] },
];

// ─── Alerts Queue (subset of FLAGGED transactions enriched) ──────────────────

export const mockAlerts: Alert[] = [
  { ...mockTransactions[2],  priority: "HIGH",   slaDeadline: sla(2),  assignedTo: undefined },
  { ...mockTransactions[7],  priority: "URGENT", slaDeadline: sla(1),  assignedTo: "analyst_02" },
  { ...mockTransactions[11], priority: "HIGH",   slaDeadline: sla(3),  assignedTo: undefined },
  { ...mockTransactions[15], priority: "MEDIUM", slaDeadline: sla(6),  assignedTo: undefined },
];

// ─── Analytics Data ───────────────────────────────────────────────────────────

export const fraudRateTrend = [
  { date: "Oct 12", total: 120, flagged: 9,  blocked: 3 },
  { date: "Oct 13", total: 145, flagged: 14, blocked: 5 },
  { date: "Oct 14", total: 98,  flagged: 6,  blocked: 2 },
  { date: "Oct 15", total: 162, flagged: 18, blocked: 7 },
  { date: "Oct 16", total: 134, flagged: 11, blocked: 4 },
  { date: "Oct 17", total: 178, flagged: 22, blocked: 8 },
  { date: "Oct 18", total: 156, flagged: 16, blocked: 6 },
];

export const riskDistribution = [
  { name: "Low (0–34)",      value: 68, color: "#10b981" },
  { name: "Medium (35–59)",  value: 19, color: "#f59e0b" },
  { name: "High (60–79)",    value: 9,  color: "#f97316" },
  { name: "Critical (80+)",  value: 4,  color: "#ef4444" },
];

export const topFlaggedMerchants = [
  { merchant: "Luxury Watches Inc",  flagged: 12, blocked: 8,  totalRisk: 91 },
  { merchant: "CryptoXchange",       flagged: 9,  blocked: 6,  totalRisk: 88 },
  { merchant: "ShadowMarket",        flagged: 7,  blocked: 7,  totalRisk: 97 },
  { merchant: "DiamondRush",         flagged: 6,  blocked: 5,  totalRisk: 95 },
  { merchant: "ElectroMart Online",  flagged: 5,  blocked: 1,  totalRisk: 65 },
  { merchant: "BetMaster Casino",    flagged: 4,  blocked: 4,  totalRisk: 84 },
];

export const categoryRisk = [
  { category: "Crypto",       avgRisk: 84, txCount: 23 },
  { category: "Jewelry",      avgRisk: 78, txCount: 41 },
  { category: "Gambling",     avgRisk: 75, txCount: 18 },
  { category: "Unknown",      avgRisk: 72, txCount: 9  },
  { category: "Finance",      avgRisk: 61, txCount: 32 },
  { category: "Electronics",  avgRisk: 43, txCount: 87 },
  { category: "Travel",       avgRisk: 28, txCount: 54 },
  { category: "Retail",       avgRisk: 15, txCount: 212 },
  { category: "Groceries",    avgRisk: 7,  txCount: 341 },
];

export const kpiSummary = {
  totalTransactions: 1250,
  totalVolume: 4_820_000,
  flaggedCount: 96,
  blockedCount: 44,
  approvedCount: 1110,
  avgRiskScore: 31.4,
  fraudRate: 7.68,
  falsePositiveRate: 3.2,
  avgReviewTime: "4m 22s",
  pendingAlerts: 4,
};