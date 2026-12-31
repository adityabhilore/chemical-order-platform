// The ONLY shape in which a user ever leaves the API. passwordHash, tokens and
// internal flags are never included (business rule 3).
export const USER_WITH_PROFILE = { customerProfile: true };

export function toPublicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    emailVerified: Boolean(user.emailVerifiedAt),
    company: user.customerProfile
      ? { name: user.customerProfile.companyName, gstin: user.customerProfile.gstin }
      : null,
    createdAt: user.createdAt,
  };
}
