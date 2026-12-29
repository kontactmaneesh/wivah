import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

if (process.env.NODE_ENV === 'production') {
  throw new Error('Development profile seed data cannot be loaded in production.');
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL is required. Configure apps/api/.env first.');
}

const databaseHost = new URL(databaseUrl).hostname;
if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(databaseHost)) {
  throw new Error(`Refusing to seed a non-local database host: ${databaseHost}`);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
const now = new Date();
const reviewedAt = now;

const demoProfiles = [
  {
    seedIndex: 1,
    key: 'aditi-rao',
    name: 'Aditi Rao',
    gender: 'WOMAN',
    age: 28,
    city: 'Bengaluru',
    state: 'Karnataka',
    profession: 'Software Engineer',
    education: 'M.Tech',
    headline: 'Building a thoughtful life, one day at a time.',
    aboutMe: 'A curious professional who enjoys weekend walks, good books, and time with family.',
  },
  {
    seedIndex: 2,
    key: 'nisha-shah',
    name: 'Nisha Shah',
    gender: 'WOMAN',
    age: 27,
    city: 'Pune',
    state: 'Maharashtra',
    profession: 'Product Manager',
    education: 'MBA',
    headline: 'Warm, grounded, and always learning.',
    aboutMe: 'Enjoys exploring new places, sharing meals with family, and discovering independent films.',
  },
  {
    seedIndex: 3,
    key: 'meera-iyer',
    name: 'Meera Iyer',
    gender: 'WOMAN',
    age: 29,
    city: 'Chennai',
    state: 'Tamil Nadu',
    profession: 'Data Analyst',
    education: 'M.Sc.',
    headline: 'A calm optimist with a love for music.',
    aboutMe: 'Likes classical music, cooking with family, and quiet weekends by the sea.',
  },
  {
    seedIndex: 4,
    key: 'arjun-nair',
    name: 'Arjun Nair',
    gender: 'MAN',
    age: 30,
    city: 'Kochi',
    state: 'Kerala',
    profession: 'Civil Engineer',
    education: 'B.Tech',
    headline: 'Practical by nature and optimistic about what is ahead.',
    aboutMe: 'Enjoys cycling, regional food, and spending unhurried time with friends and family.',
  },
  {
    seedIndex: 5,
    key: 'rohan-mehta',
    name: 'Rohan Mehta',
    gender: 'MAN',
    age: 31,
    city: 'Mumbai',
    state: 'Maharashtra',
    profession: 'Finance Analyst',
    education: 'MBA',
    headline: 'Family-oriented, thoughtful, and curious.',
    aboutMe: 'Enjoys live music, cricket, and finding new neighbourhood cafés.',
  },
  {
    seedIndex: 6,
    key: 'vikram-reddy',
    name: 'Vikram Reddy',
    gender: 'MAN',
    age: 28,
    city: 'Hyderabad',
    state: 'Telangana',
    profession: 'Product Designer',
    education: 'B.Des.',
    headline: 'Creative at work and easygoing at heart.',
    aboutMe: 'Likes sketching, weekend road trips, and hosting family dinners.',
  },
  {
    seedIndex: 7,
    key: 'kavya-menon',
    name: 'Kavya Menon',
    gender: 'WOMAN',
    age: 25,
    city: 'Kochi',
    state: 'Kerala',
    profession: 'Architect',
    education: 'B.Arch.',
    headline: 'Finding beauty in thoughtful spaces and everyday moments.',
    aboutMe: 'Enjoys architecture, coastal walks, and trying recipes passed down through family.',
  },
  {
    seedIndex: 8,
    key: 'anushka-chatterjee',
    name: 'Anushka Chatterjee Mukherjee',
    gender: 'WOMAN',
    age: 30,
    city: 'Kolkata',
    state: 'West Bengal',
    profession: 'Public Health Researcher',
    education: 'MPH',
    headline: 'Curious about people, culture, and better ways to help communities.',
    aboutMe: 'Loves old Kolkata cafés, Bengali literature, and long conversations with friends.',
  },
  {
    seedIndex: 9,
    key: 'sana-khan',
    name: 'Sana Khan',
    gender: 'WOMAN',
    age: 24,
    city: 'Jaipur',
    state: 'Rajasthan',
    profession: 'UX Researcher',
    education: 'B.Des.',
    headline: 'A listener by nature and a designer by profession.',
    aboutMe: 'Enjoys visiting art spaces, journaling, and discovering local food with family.',
  },
  {
    seedIndex: 10,
    key: 'diya-iyengar',
    name: 'Diya Iyengar',
    gender: 'WOMAN',
    age: 32,
    city: 'Coimbatore',
    state: 'Tamil Nadu',
    profession: 'Veterinary Surgeon',
    education: 'BVSc & AH',
    headline: 'Compassionate at work, happiest around animals and family.',
    aboutMe: 'Spends free time gardening, reading, and helping at a neighbourhood animal shelter.',
  },
  {
    seedIndex: 11,
    key: 'priyanka-das',
    name: 'Priyanka Das',
    gender: 'WOMAN',
    age: 27,
    city: 'Bhubaneswar',
    state: 'Odisha',
    profession: 'Chartered Accountant',
    education: 'CA',
    headline: 'Grounded, organised, and always making room for a little fun.',
    aboutMe: 'Likes classical dance, weekend train journeys, and hosting cousins for dinner.',
  },
  {
    seedIndex: 12,
    key: 'tara-fernandes',
    name: 'Tara Fernandes',
    gender: 'WOMAN',
    age: 34,
    city: 'Goa',
    state: 'Goa',
    profession: 'Senior Sustainability Program Manager',
    education: 'M.Sc. Environmental Science',
    headline: 'Working toward a more sustainable future, one practical step at a time.',
    aboutMe: 'Enjoys swimming, live music, and relaxed Sunday lunches with family.',
  },
  {
    seedIndex: 13,
    key: 'aditya-kulkarni',
    name: 'Aditya Kulkarni',
    gender: 'MAN',
    age: 26,
    city: 'Nashik',
    state: 'Maharashtra',
    profession: 'Mechanical Engineer',
    education: 'B.E. Mechanical',
    headline: 'Practical, positive, and happiest when making something work better.',
    aboutMe: 'Enjoys cycling, Marathi plays, and exploring the countryside with friends.',
  },
  {
    seedIndex: 14,
    key: 'kabir-bose',
    name: 'Kabir Bose',
    gender: 'MAN',
    age: 33,
    city: 'Kolkata',
    state: 'West Bengal',
    profession: 'Data Scientist',
    education: 'M.S. Computer Science',
    headline: 'Enjoys finding patterns at work and new stories everywhere else.',
    aboutMe: 'Reads history, follows football, and makes time for family over the weekend.',
  },
  {
    seedIndex: 15,
    key: 'ishaan-varma',
    name: 'Ishaan Varma',
    gender: 'MAN',
    age: 29,
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    profession: 'Civil Services Officer',
    education: 'M.A. Economics',
    headline: 'Thoughtful about public service and appreciative of the small things.',
    aboutMe: 'Likes Urdu poetry, morning walks, and sharing home-cooked meals with family.',
  },
  {
    seedIndex: 16,
    key: 'rohit-patil',
    name: 'Rohit Patil',
    gender: 'MAN',
    age: 24,
    city: 'Kolhapur',
    state: 'Maharashtra',
    profession: 'Pharmacist',
    education: 'B.Pharm.',
    headline: 'Steady and caring, with a genuine interest in health and wellbeing.',
    aboutMe: 'Enjoys badminton, regional cinema, and visiting relatives whenever possible.',
  },
  {
    seedIndex: 17,
    key: 'neel-bhattacharya',
    name: 'Neel Bhattacharya',
    gender: 'MAN',
    age: 35,
    city: 'Guwahati',
    state: 'Assam',
    profession: 'Operations Director',
    education: 'MBA Operations',
    headline: 'Calm under pressure and happiest when bringing people together.',
    aboutMe: 'Loves the hills, Assamese music, and slow weekends with family and friends.',
  },
  {
    seedIndex: 18,
    key: 'vivek-srinivasan',
    name: 'Vivek Srinivasan',
    gender: 'MAN',
    age: 28,
    city: 'Mysuru',
    state: 'Karnataka',
    profession: 'Teacher and Education Coordinator',
    education: 'M.Ed.',
    headline: 'Believes good teaching starts with patience and curiosity.',
    aboutMe: 'Enjoys classical music, heritage walks, and spending time with his nieces and nephews.',
  },
];

function idFor(number) {
  return `00000000-0000-4000-8000-${number.toString().padStart(12, '0')}`;
}

function dateOfBirthForAge(age) {
  return new Date(Date.UTC(now.getUTCFullYear() - age, 0, 1));
}

const fixtureKeys = new Set();
const fixtureIndices = new Set();
for (const profile of demoProfiles) {
  if (fixtureKeys.has(profile.key) || fixtureIndices.has(profile.seedIndex)) {
    throw new Error(`Duplicate demo fixture key or seed index: ${profile.key} (${profile.seedIndex})`);
  }
  fixtureKeys.add(profile.key);
  fixtureIndices.add(profile.seedIndex);
}

async function seedProfile(profileData) {
  const userId = idFor(profileData.seedIndex);
  const profileId = idFor(100 + profileData.seedIndex);
  const revisionId = idFor(200 + profileData.seedIndex);
  const email = `demo.${profileData.key}@example.test`;

  await prisma.$transaction(async (tx) => {
    const demoUser = await tx.user.upsert({
      where: { email },
      update: { status: 'ACTIVE', emailVerifiedAt: now },
      create: { id: userId, email, status: 'ACTIVE', emailVerifiedAt: now },
    });

    await tx.profile.upsert({
      where: { id: profileId },
      update: { createdByUserId: demoUser.id, status: 'APPROVED', visibility: 'PUBLIC' },
      create: {
        id: profileId,
        profileCode: `WV-${String(profileData.seedIndex).padStart(6, '0')}`,
        createdByUserId: demoUser.id,
        status: 'APPROVED',
        visibility: 'PUBLIC',
      },
    });

    await tx.profileRevision.upsert({
      where: { id: revisionId },
      update: {
        profileId,
        revisionNumber: 1,
        status: 'APPROVED',
        displayName: profileData.name,
        gender: profileData.gender,
        dateOfBirth: dateOfBirthForAge(profileData.age),
        maritalStatus: 'NEVER_MARRIED',
        headline: profileData.headline,
        aboutMe: profileData.aboutMe,
        countryCode: 'IN',
        state: profileData.state,
        city: profileData.city,
        highestQualification: profileData.education,
        profession: profileData.profession,
        submittedAt: reviewedAt,
        reviewedAt,
      },
      create: {
        id: revisionId,
        profileId,
        revisionNumber: 1,
        status: 'APPROVED',
        displayName: profileData.name,
        gender: profileData.gender,
        dateOfBirth: dateOfBirthForAge(profileData.age),
        maritalStatus: 'NEVER_MARRIED',
        headline: profileData.headline,
        aboutMe: profileData.aboutMe,
        countryCode: 'IN',
        state: profileData.state,
        city: profileData.city,
        highestQualification: profileData.education,
        profession: profileData.profession,
        submittedAt: reviewedAt,
        reviewedAt,
      },
    });

    await tx.profile.update({
      where: { id: profileId },
      data: { publishedRevisionId: revisionId },
    });

    for (const section of ['EDUCATION', 'CAREER']) {
      await tx.profileSectionVisibility.upsert({
        where: { profileId_section: { profileId, section } },
        update: { visibility: 'PUBLIC' },
        create: { profileId, section, visibility: 'PUBLIC' },
      });
    }
  });
}

try {
  for (const profile of demoProfiles) {
    await seedProfile(profile);
  }
  const brideCount = demoProfiles.filter(({ gender }) => gender === 'WOMAN').length;
  const groomCount = demoProfiles.filter(({ gender }) => gender === 'MAN').length;
  console.log(`Seeded ${demoProfiles.length} fictional public profiles (${brideCount} Bride, ${groomCount} Groom).`);
} finally {
  await prisma.$disconnect();
}
