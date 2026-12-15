const illustrativePortraits: Record<string, string> = {
  '00000000-0000-4000-8000-000000000101': '/images/demo-profiles/aditi-rao.jpg',
  '00000000-0000-4000-8000-000000000102': '/images/demo-profiles/nisha-shah.jpg',
  '00000000-0000-4000-8000-000000000103': '/images/demo-profiles/meera-iyer.jpg',
  '00000000-0000-4000-8000-000000000104': '/images/demo-profiles/arjun-nair.jpg',
  '00000000-0000-4000-8000-000000000105': '/images/demo-profiles/rohan-mehta.jpg',
  '00000000-0000-4000-8000-000000000106': '/images/demo-profiles/vikram-reddy.jpg',
};

export function getIllustrativePortrait(profileId: string) {
  return illustrativePortraits[profileId];
}
