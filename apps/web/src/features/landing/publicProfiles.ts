import type { PublicProfile } from './landing.types';

// Temporary presentation data only. Replace with the privacy-filtered public API response.
export const publicProfiles: PublicProfile[] = [
  {
    id: 'priya-nair', name: 'Priya N.', age: 28, category: 'BRIDE', genderLabel: 'Woman', maritalStatus: 'Never married', city: 'Bengaluru',
    profession: 'Software Engineer', education: 'M.Tech', headline: 'I enjoy building useful things, exploring new places, and spending time with family.',
    image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: 'ananya-desai', name: 'Ananya D.', age: 27, category: 'BRIDE', genderLabel: 'Woman', maritalStatus: 'Never married', city: 'Pune',
    profession: 'Product Manager', education: 'MBA', headline: 'I value curiosity, kindness, and a close connection with family.',
    image: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: 'meera-iyer', name: 'Meera I.', age: 26, category: 'BRIDE', genderLabel: 'Woman', maritalStatus: 'Never married', city: 'Chennai',
    profession: 'Data Analyst', education: 'M.Sc', headline: 'I like music, thoughtful conversations, and making time for the people I love.',
    image: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: 'rashmi-kulkarni', name: 'Rashmi K.', age: 29, category: 'BRIDE', genderLabel: 'Woman', maritalStatus: 'Never married', city: 'Hyderabad',
    profession: 'UX Designer', education: 'B.Des', headline: 'I enjoy design, weekend walks, and a warm, family-oriented home.',
    image: 'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: 'arjun-mehta', name: 'Arjun M.', age: 30, category: 'GROOM', genderLabel: 'Man', maritalStatus: 'Never married', city: 'Mumbai',
    profession: 'Civil Engineer', education: 'M.Tech', headline: 'I enjoy architecture, cricket, and relaxed evenings with family and friends.',
    image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: 'rohan-kapoor', name: 'Rohan K.', age: 31, category: 'GROOM', genderLabel: 'Man', maritalStatus: 'Never married', city: 'Delhi',
    profession: 'Business Analyst', education: 'MBA', headline: 'I appreciate honesty, good food, and discovering new corners of the city.',
    image: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=900&q=85',
  },
];

export function findPublicProfile(profileId: string | undefined) {
  return publicProfiles.find((profile) => profile.id === profileId);
}
