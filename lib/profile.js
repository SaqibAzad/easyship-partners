const PROFILE_KEY = 'easyship_partner_profile';

export function loadProfile() {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
  } catch { return null; }
}

export function saveProfile(data) {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(data)); return true; } catch { return false; }
}

export function isProfileComplete(profile) {
  if (!profile) return false;
  return !!(profile.businessName && profile.contactPhone && profile.city && profile.address);
}
