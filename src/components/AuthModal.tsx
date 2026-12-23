import {
  ArrowRight,
  Crosshair,
  Eye,
  EyeOff,
  Heart,
  Home,
  Loader2,
  Lock,
  Mail,
  User,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { MenuItem } from '../data/restaurantData';
import { signInWithGooglePopup } from '../firebase';
import { upsertUserProfileToFirestore } from '../services/firestoreSync';
import {
  deriveDisplayNameFromEmail,
  validateAuthInput,
  type AuthMode,
  type SignedInUser,
  type UserGeoCoords,
} from '../utils/auth';
import { formatPrice } from '../utils/menu';

interface AuthModalProps {
  isOpen: boolean;
  initialMode: AuthMode;
  pendingDish: MenuItem | null;
  onClose: () => void;
  onContinueAsGuest?: () => void;
  onSuccess: (user: SignedInUser, mode: AuthMode) => void;
}

export function AuthModal({
  isOpen,
  initialMode,
  pendingDish,
  onClose,
  onContinueAsGuest,
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [homeLocation, setHomeLocation] = useState('');
  const [homeCoords, setHomeCoords] = useState<UserGeoCoords | undefined>(undefined);
  const [detectingHomeGps, setDetectingHomeGps] = useState(false);
  const [homeGpsMessage, setHomeGpsMessage] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
    homeLocation?: string;
  }>({});

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setErrors({});
    setGoogleError(null);
    setShowPassword(false);
    setHomeGpsMessage(null);
  }, [isOpen, initialMode, pendingDish?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCaptureHomeGps = () => {
    setHomeGpsMessage(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setHomeGpsMessage('GPS unavailable on this device—just type your home address below.');
      return;
    }

    setDetectingHomeGps(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
        };
        setHomeCoords(coords);
        if (!homeLocation.trim()) {
          setHomeLocation(`Home Pin (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`);
          setErrors((prev) => ({ ...prev, homeLocation: undefined }));
        }
        setDetectingHomeGps(false);
        setHomeGpsMessage('Home GPS pin saved to your profile.');
      },
      () => {
        setDetectingHomeGps(false);
        setHomeGpsMessage('Could not access GPS—type your home address directly below.');
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 0 },
    );
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateAuthInput({
      mode,
      name,
      email,
      password,
      homeLocation,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    const resolvedName =
      mode === 'register' && name.trim()
        ? name.trim()
        : deriveDisplayNameFromEmail(email);

    onSuccess(
      {
        name: resolvedName,
        email: email.trim(),
        homeLocation: homeLocation.trim(),
        homeCoords,
      },
      mode,
    );
    setName('');
    setEmail('');
    setPassword('');
    setHomeLocation('');
    setHomeCoords(undefined);
    setHomeGpsMessage(null);
    setErrors({});
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#1C1917]/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(event) => event.stopPropagation()}
        className="animate-toast-in w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl bg-[#FAF8F5] dark:bg-[#1C1917] shadow-2xl border border-[#1E293B]/10 dark:border-white/12"
      >
        {/* Top Warm Accent Header */}
        <div className="relative px-6 pt-6 pb-5 bg-white dark:bg-[#231F1C] border-b border-[#1E293B]/8 dark:border-white/10">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="absolute top-4 right-4 w-9 h-9 rounded-full text-[#64748B] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#FAF8F5] hover:bg-[#1E293B]/6 dark:hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EA580C]"
          >
            <X className="w-4.5 h-4.5" />
          </button>

          <div className="inline-flex items-center gap-2 text-[#1C1917] dark:text-[#FAF8F5]">
            <span
              className="w-8 h-8 rounded-lg bg-[#EA580C] text-white flex items-center justify-center shrink-0 shadow-xs"
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2.1">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 3c1.8 2.4 4.5 4.9 4.5 8.6a4.5 4.5 0 1 1-9 0c0-1.6.7-3.2 1.8-4.5.2 1.2.9 2.1 1.8 2.5C11.1 7.2 11.4 5 12 3Z"
                />
              </svg>
            </span>
            <span className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight">
              Saffron &amp; Hearth
            </span>
          </div>

          <h2
            id="auth-modal-title"
            className="mt-3 font-[family-name:var(--font-display)] text-2xl sm:text-[26px] font-bold text-[#1C1917] dark:text-[#FAF8F5] leading-tight"
          >
            {mode === 'login' ? 'Welcome back to the hearth.' : 'Join the Saffron & Hearth table.'}
          </h2>

          {/* Happy Note Card */}
          <div
            data-testid="auth-happy-note"
            className="mt-4 rounded-2xl bg-[#15803D]/8 dark:bg-[#15803D]/18 border border-[#15803D]/20 dark:border-[#4ADE80]/25 px-4 py-3 flex items-start gap-3"
          >
            <span
              className="w-7 h-7 rounded-full bg-[#15803D] text-white flex items-center justify-center shrink-0 mt-0.5"
              aria-hidden="true"
            >
              <Heart className="w-3.5 h-3.5 fill-current" />
            </span>
            <p className="text-xs sm:text-[13px] text-[#1E293B] dark:text-[#E7E5E4] leading-relaxed">
              {pendingDish ? (
                <>
                  <strong className="text-[#15803D] dark:text-[#4ADE80]">
                    Wonderful choice!
                  </strong>{' '}
                  We saved{' '}
                  <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                    {pendingDish.name} ({formatPrice(pendingDish.price)})
                  </span>{' '}
                  in your tasting list. Add your home location once during sign in so future
                  home deliveries skip extra location prompts.
                </>
              ) : (
                <>
                  <strong className="text-[#15803D] dark:text-[#4ADE80]">
                    So glad you&apos;re here!
                  </strong>{' '}
                  Save your home location while signing in so ordering from home is effortless—even
                  for Cash on Delivery.
                </>
              )}
            </p>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6 space-y-5">
          {/* Google Sign-In (Firebase Auth Popup) */}
          <div className="space-y-2">
            <button
              type="button"
              data-testid="auth-google-btn"
              disabled={googleLoading}
              onClick={async () => {
                setGoogleError(null);
                setGoogleLoading(true);
                try {
                  const fbUser = await signInWithGooglePopup();
                  const userEmail = fbUser.email || '';
                  const displayName =
                    fbUser.displayName || deriveDisplayNameFromEmail(userEmail) || 'Guest';
                  const savedHome = homeLocation.trim();
                  void upsertUserProfileToFirestore({
                    uid: fbUser.uid,
                    displayName,
                    email: userEmail,
                    ...(savedHome ? { homeLocation: savedHome } : {}),
                  }).catch(() => {});
                  onSuccess(
                    {
                      name: displayName,
                      email: userEmail,
                      homeLocation: savedHome || 'Kathmandu Valley',
                      ...(homeCoords ? { homeCoords } : {}),
                    },
                    'login',
                  );
                } catch (err) {
                  const code =
                    err && typeof err === 'object' && 'code' in err
                      ? String((err as { code?: unknown }).code)
                      : '';
                  if (code !== 'auth/popup-closed-by-user') {
                    setGoogleError(
                      'Could not complete Google sign-in. Please allow popups or use the form below.',
                    );
                  }
                } finally {
                  setGoogleLoading(false);
                }
              }}
              className="w-full h-11 rounded-xl border border-[#1E293B]/15 dark:border-white/15 bg-white dark:bg-[#292524] hover:bg-[#FAF8F5] dark:hover:bg-[#332E2B] text-[#1C1917] dark:text-[#FAF8F5] text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              {googleLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#EA580C]" aria-hidden="true" />
              ) : (
                <svg viewBox="0 0 24 24" className="w-4.5 h-4.5 shrink-0" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12Z"
                  />
                </svg>
              )}
              <span>{googleLoading ? 'Connecting Google...' : 'Continue with Google'}</span>
            </button>
            {googleError ? (
              <p className="text-xs text-rose-600 dark:text-rose-400">{googleError}</p>
            ) : null}
            <div className="flex items-center gap-3 pt-1">
              <div className="h-px flex-1 bg-[#1E293B]/10 dark:bg-white/10" />
              <span className="text-[11px] uppercase tracking-wider text-[#64748B] dark:text-[#A8A29E] font-medium">
                or email
              </span>
              <div className="h-px flex-1 bg-[#1E293B]/10 dark:bg-white/10" />
            </div>
          </div>

          {/* Segmented Mode Switcher */}
          <div
            role="tablist"
            aria-label="Account mode"
            className="grid grid-cols-2 p-1 rounded-xl bg-[#1E293B]/6 dark:bg-white/8"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setErrors({});
              }}
              className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-white dark:bg-[#1C1917] text-[#1C1917] dark:text-[#FAF8F5] shadow-xs'
                  : 'text-[#64748B] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#FAF8F5]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setErrors({});
              }}
              className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                mode === 'register'
                  ? 'bg-white dark:bg-[#1C1917] text-[#1C1917] dark:text-[#FAF8F5] shadow-xs'
                  : 'text-[#64748B] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#FAF8F5]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User
                    className="w-4 h-4 text-[#64748B] dark:text-[#A8A29E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value);
                      if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                    }}
                    placeholder="Maya Lindholm"
                    className="w-full rounded-xl bg-white dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 pl-10 pr-3.5 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 dark:placeholder:text-[#A8A29E]/60 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>
                {errors.name && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                    {errors.name}
                  </p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-[#64748B] dark:text-[#A8A29E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  placeholder="you@example.com"
                  className="w-full rounded-xl bg-white dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 pl-10 pr-3.5 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 dark:placeholder:text-[#A8A29E]/60 focus:outline-none focus:border-[#EA580C]"
                />
              </div>
              {errors.email && (
                <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                  {errors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-[#64748B] dark:text-[#A8A29E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (errors.password) {
                      setErrors((prev) => ({ ...prev, password: undefined }));
                    }
                  }}
                  placeholder="Enter at least 6 characters"
                  className="w-full rounded-xl bg-white dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 pl-10 pr-10 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 dark:placeholder:text-[#A8A29E]/60 focus:outline-none focus:border-[#EA580C]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#64748B] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#FAF8F5] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                  {errors.password}
                </p>
              )}
            </div>

            {/* Mandatory Home Location Field */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="auth-home-location"
                  className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4]"
                >
                  Your Home Location
                </label>
                <button
                  type="button"
                  data-testid="auth-detect-home-gps"
                  onClick={handleCaptureHomeGps}
                  disabled={detectingHomeGps}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#EA580C] dark:text-[#FB923C] hover:underline disabled:opacity-60 cursor-pointer"
                >
                  {detectingHomeGps ? (
                    <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <Crosshair className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>{homeCoords ? 'GPS Pinned' : 'Pin Home GPS'}</span>
                </button>
              </div>
              <div className="relative">
                <Home
                  className="w-4 h-4 text-[#64748B] dark:text-[#A8A29E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="auth-home-location"
                  type="text"
                  value={homeLocation}
                  onChange={(event) => {
                    setHomeLocation(event.target.value);
                    if (errors.homeLocation) {
                      setErrors((prev) => ({ ...prev, homeLocation: undefined }));
                    }
                  }}
                  placeholder="e.g. Lazimpat Ward 2, House 14B, Kathmandu"
                  className="w-full rounded-xl bg-white dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 pl-10 pr-3.5 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 dark:placeholder:text-[#A8A29E]/60 focus:outline-none focus:border-[#EA580C]"
                />
              </div>
              <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#A8A29E]">
                Saved once on login—when you order delivery from home, we won&apos;t ask for your
                location again.
              </p>
              {homeGpsMessage && (
                <p className="mt-1 text-[11px] font-medium text-[#15803D] dark:text-[#4ADE80]">
                  {homeGpsMessage}
                </p>
              )}
              {errors.homeLocation && (
                <p
                  role="alert"
                  data-testid="auth-home-location-error"
                  className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]"
                >
                  {errors.homeLocation}
                </p>
              )}
            </div>

            <button
              type="submit"
              data-testid="auth-submit-btn"
              className="btn-shine w-full inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#EA580C] to-[#D9480F] hover:from-[#C2410C] hover:to-[#B43C08] text-white font-semibold py-3 px-6 text-sm shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
            >
              <span>
                {mode === 'login'
                  ? pendingDish
                    ? 'Sign In & Save My Dish'
                    : 'Sign In & Save Home Location'
                  : 'Create Free Account'}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>

          <div className="text-center pt-1">
            <button
              type="button"
              onClick={pendingDish && onContinueAsGuest ? onContinueAsGuest : onClose}
              className="text-xs font-medium text-[#64748B] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#FAF8F5] underline underline-offset-4 cursor-pointer"
            >
              {pendingDish
                ? 'Continue as guest to choose Delivery, Table or Room'
                : 'Continue browsing menu as guest'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
