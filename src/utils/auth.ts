export type AuthMode = 'login' | 'register';

export interface UserGeoCoords {
  lat: number;
  lng: number;
}

export interface SignedInUser {
  name: string;
  email: string;
  homeLocation: string;
  homeCoords?: UserGeoCoords;
}

export interface AuthValidationResult {
  valid: boolean;
  errors: {
    name?: string;
    email?: string;
    password?: string;
    homeLocation?: string;
  };
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateAuthInput(input: {
  mode: AuthMode;
  name?: string;
  email: string;
  password: string;
  homeLocation: string;
}): AuthValidationResult {
  const errors: AuthValidationResult['errors'] = {};

  if (input.mode === 'register' && (input.name ?? '').trim().length < 2) {
    errors.name = 'Please enter your name (at least 2 characters).';
  }

  const trimmedEmail = input.email.trim();
  if (!EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (input.password.trim().length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }

  if (input.homeLocation.trim().length < 5) {
    errors.homeLocation = 'Please enter your home address or area (at least 5 characters).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function deriveDisplayNameFromEmail(email: string): string {
  const localPart = email.trim().split('@')[0] ?? 'Guest';
  const cleaned = localPart.replace(/[._-]+/g, ' ').trim();
  if (!cleaned) return 'Guest';
  return cleaned
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}
