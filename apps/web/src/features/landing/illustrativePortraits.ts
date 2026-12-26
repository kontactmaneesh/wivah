const illustrativePortraits: Record<string, string> = {
  '00000000-0000-4000-8000-000000000101': '/images/demo-profiles/aditi-rao.jpg',
  '00000000-0000-4000-8000-000000000102': '/images/demo-profiles/nisha-shah.jpg',
  '00000000-0000-4000-8000-000000000103': '/images/demo-profiles/meera-iyer.jpg',
  '00000000-0000-4000-8000-000000000104': '/images/demo-profiles/arjun-nair.jpg',
  '00000000-0000-4000-8000-000000000105': '/images/demo-profiles/rohan-mehta.jpg',
  '00000000-0000-4000-8000-000000000106': '/images/demo-profiles/vikram-reddy.jpg',
  '00000000-0000-4000-8000-000000000107': '/images/demo-profiles/kavya-menon.jpg',
  '00000000-0000-4000-8000-000000000108': '/images/demo-profiles/anushka-chatterjee.jpg',
  '00000000-0000-4000-8000-000000000109': '/images/demo-profiles/sana-khan.jpg',
  '00000000-0000-4000-8000-000000000110': '/images/demo-profiles/diya-iyengar.jpg',
  '00000000-0000-4000-8000-000000000111': '/images/demo-profiles/priyanka-das.jpg',
  '00000000-0000-4000-8000-000000000112': '/images/demo-profiles/tara-fernandes.jpg',
  '00000000-0000-4000-8000-000000000113': '/images/demo-profiles/aditya-kulkarni.jpg',
  '00000000-0000-4000-8000-000000000114': '/images/demo-profiles/kabir-bose.jpg',
  '00000000-0000-4000-8000-000000000115': '/images/demo-profiles/ishaan-varma.jpg',
  '00000000-0000-4000-8000-000000000116': '/images/demo-profiles/rohit-patil.jpg',
  '00000000-0000-4000-8000-000000000117': '/images/demo-profiles/neel-bhattacharya.jpg',
  '00000000-0000-4000-8000-000000000118': '/images/demo-profiles/vivek-srinivasan.jpg',
};

export function getIllustrativePortrait(profileId: string) {
  return illustrativePortraits[profileId];
}
