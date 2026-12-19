import type { Severity } from '../../../../packages/shared-types';

export const CATEGORY_LABELS: Record<string, string> = {
  FALSE_URGENCY: 'False Urgency & Scarcity',
  SCARCITY: 'Artificial Scarcity',
  SOCIAL_PROOF: 'Social Proof Pressure',
  BASKET_SNEAKING: 'Basket Sneaking',
  CONFIRM_SHAMING: 'Confirmshaming',
  FORCED_ACTION: 'Forced Action',
  SUBSCRIPTION_TRAP: 'Subscription Trap',
  INTERFACE_INTERFERENCE: 'Interface Interference',
  BAIT_AND_SWITCH: 'Bait & Switch',
  DRIP_PRICING: 'Drip Pricing',
  DISGUISED_AD: 'Disguised Advertisement',
  NAGGING: 'Nagging',
  TRICK_WORDING: 'Trick Wording',
  SAAS_BILLING: 'SaaS Billing',
  ROGUE_MALWARE: 'Rogue Malware',
};

export function formatCategory(cat: string): string {
  return CATEGORY_LABELS[cat] ?? cat.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function riskTone(score: number): {
  kind: 'safe' | 'warn' | 'danger';
  label: string;
  text: string;
  bg: string;
  stroke: string;
  glow: string;
} {
  if (score >= 60) {
    return {
      kind: 'danger',
      label: 'High Risk',
      text: '#872121',
      bg: '#f2e2e2',
      stroke: '#942929',
      glow: 'rgba(148, 41, 41, 0.2)',
    };
  }
  if (score >= 28) {
    return {
      kind: 'warn',
      label: 'Moderate',
      text: '#7d4714',
      bg: '#f0e6da',
      stroke: '#8f5319',
      glow: 'rgba(143, 83, 25, 0.2)',
    };
  }
  return {
    kind: 'safe',
    label: 'Low Risk',
    text: '#1f4b43',
    bg: '#e3ebe9',
    stroke: '#1f4b43',
    glow: 'rgba(31, 75, 67, 0.2)',
  };
}

export function severityStyle(sev: Severity): { text: string; bg: string; label: string } {
  if (sev === 'high') return { text: '#872121', bg: '#f2e2e2', label: 'High' };
  if (sev === 'medium') return { text: '#7d4714', bg: '#f0e6da', label: 'Medium' };
  return { text: '#1f4b43', bg: '#e3ebe9', label: 'Low' };
}

export function formatDate(iso: string): string {
  const normalized = iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
