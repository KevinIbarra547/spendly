import { ChartCandlestick, GraduationCap, House, Store, Wallet, type IconNode } from 'lucide';

/** One entry per left-nav section (card #86: Home, Budget, Business, Learn, Stocks; SPEC A.18). */
export interface Section {
  /** Screen key, used in the URL hash and in data-screen for Coach context later (A.18). */
  key: string;
  label: string;
  icon: IconNode;
}

export const SECTIONS: readonly Section[] = [
  { key: 'home', label: 'Home', icon: House },
  { key: 'budget', label: 'Budget', icon: Wallet },
  { key: 'business', label: 'Business', icon: Store },
  { key: 'learn', label: 'Learn', icon: GraduationCap },
  { key: 'stocks', label: 'Stocks', icon: ChartCandlestick },
];

export const DEFAULT_SECTION = SECTIONS[0];
