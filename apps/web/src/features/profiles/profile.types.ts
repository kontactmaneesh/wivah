export type ProfileGender = 'WOMAN' | 'MAN' | 'NON_BINARY' | 'SELF_DESCRIBED' | 'PREFER_NOT_TO_SAY';
export type MaritalStatus = 'NEVER_MARRIED' | 'DIVORCED' | 'WIDOWED' | 'SEPARATED' | 'OTHER';

export interface ProfileDraftFields {
  displayName: string | null;
  gender: ProfileGender | null;
  genderDescription: string | null;
  dateOfBirth: string | null;
  heightCm: number | null;
  preferredHeightMinCm: number | null;
  preferredHeightMaxCm: number | null;
  maritalStatus: MaritalStatus | null;
  maritalStatusDetails: string | null;
  headline: string | null;
  aboutMe: string | null;
  countryCode: string | null;
  state: string | null;
  city: string | null;
  highestQualification: string | null;
  profession: string | null;
}

export interface MemberProfilePreview {
  profileId: string;
  status: string;
  visibility: 'PRIVATE' | 'PUBLIC' | 'REGISTERED_USERS';
  privateDraft: boolean;
  displayName: string | null;
  age: number | null;
  gender: ProfileGender | null;
  maritalStatus: MaritalStatus | null;
  city?: string;
  countryCode?: string;
  highestQualification?: string;
  profession?: string;
  headline?: string;
  aboutMe?: string;
}

export interface MemberProfileDraft {
  id: string;
  status: string;
  visibility: 'PRIVATE' | 'PUBLIC' | 'REGISTERED_USERS';
  submittedAt: string | null;
  revision: (ProfileDraftFields & { id: string; revisionNumber: number; status: string; updatedAt: string }) | null;
  completion: {
    percent: number;
    completeRequiredFields: number;
    requiredFields: number;
  };
  latestDecision: { decision: 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED'; reason: string | null; revisionId: string; decidedAt: string } | null;
  correctionOfRevisionId: string | null;
}
