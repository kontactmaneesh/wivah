import type { DashboardNavItem, MatchProfile, QuickAction } from '../dashboard.types';

export const sampleMatches: MatchProfile[] = [
  {
    id: 'priya',
    name: 'Priya Nair',
    age: 28,
    city: 'Bengaluru',
    profession: 'Software professional',
    education: 'M.Tech',
    score: 92,
    reasons: ['Age preference', 'Location preference'],
    image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=720&q=85',
  },
  {
    id: 'ananya',
    name: 'Ananya Desai',
    age: 27,
    city: 'Pune',
    profession: 'Product manager',
    education: 'MBA',
    score: 88,
    reasons: ['Education preference', 'Career preference'],
    image: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=720&q=85',
  },
  {
    id: 'meera',
    name: 'Meera Iyer',
    age: 26,
    city: 'Chennai',
    profession: 'Data analyst',
    education: 'M.Sc',
    score: 86,
    reasons: ['Age preference', 'Education preference'],
    image: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=720&q=85',
  },
  {
    id: 'rashmi',
    name: 'Rashmi Kulkarni',
    age: 29,
    city: 'Hyderabad',
    profession: 'UX designer',
    education: 'B.Des',
    score: 84,
    reasons: ['Career preference', 'Location preference'],
    image: 'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=720&q=85',
  },
];

export const dashboardNavigation: DashboardNavItem[] = [
  { label: 'Dashboard', icon: 'grid', target: '#dashboard' },
  { label: 'Discover Matches', icon: 'search', target: '#recommendations' },
  { label: 'My Profile', icon: 'user', target: '#profile-completion' },
  { label: 'Interests', icon: 'mail', target: '#interests' },
  { label: 'Shortlisted', icon: 'heart', target: '#shortlisted' },
  { label: 'Notifications', icon: 'bell', target: '#notifications' },
];

export const quickActions: QuickAction[] = [
  { label: 'Edit profile', icon: 'edit', message: 'Profile editing will be connected in a later step.' },
  { label: 'Upload photos', icon: 'camera', message: 'Photo upload will be connected in a later step.' },
  { label: 'Update preferences', icon: 'sliders', message: 'Preference editing will be connected in a later step.' },
];
