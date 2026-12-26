export type IconName =
  | 'grid'
  | 'search'
  | 'user'
  | 'heart'
  | 'mail'
  | 'bell'
  | 'help'
  | 'settings'
  | 'support'
  | 'pin'
  | 'briefcase'
  | 'education'
  | 'arrow'
  | 'check'
  | 'sliders'
  | 'camera'
  | 'edit'
  | 'send'
  | 'close'
  | 'menu';

export interface MatchProfile {
  id: string;
  name: string;
  age: number;
  city: string;
  profession: string;
  education: string;
  score: number;
  reasons: string[];
  image: string;
}

export interface DashboardNavItem {
  label: string;
  icon: IconName;
  target?: string;
}

export interface QuickAction {
  label: string;
  icon: IconName;
  message: string;
}

export type PreviewAction = (message: string) => void;
