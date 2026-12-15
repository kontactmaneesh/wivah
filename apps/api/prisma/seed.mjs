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
];

function idFor(number) {
  return `00000000-0000-4000-8000-${number.toString().padStart(12, '0')}`;
}

function dateOfBirthForAge(age) {
  return new Date(Date.UTC(now.getUTCFullYear() - age, 0, 1));
}

async function seedProfile(profileData, index) {
  const userId = idFor(index);
  const profileId = idFor(100 + index);
  const revisionId = idFor(200 + index);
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
  for (const [index, profile] of demoProfiles.entries()) {
    await seedProfile(profile, index + 1);
  }
  console.log(`Seeded ${demoProfiles.length} fictional public profiles (3 Bride, 3 Groom).`);
} finally {
  await prisma.$disconnect();
}
