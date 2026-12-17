import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X, Shield, Phone, Mail, Lock } from 'lucide-react';
import { UserSession } from '../types/civic';
import {
  claimAdminPassword,
  fetchAdminStatus,
  loginAdmin,
  loginWithEmail,
  registerCitizen,
  requestPhoneOtp,
  verifyPhoneOtp,
} from '../services/civicApi';
import { KarnatakaNagaraSabeLogo } from './CivicLogos';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'citizen' | 'admin';
  onClose: () => void;
  onSuccess: (session: UserSession) => void;
}

export function AuthModal({
  open,
  initialMode = 'citizen',
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [roleTab, setRoleTab] = useState<'citizen' | 'admin'>(initialMode);
  const [citizenMethod, setCitizenMethod] = useState<'email' | 'otp'>('email');
  const [isRegister, setIsRegister] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [phone, setPhone] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);

  const [requiresAdminClaim, setRequiresAdminClaim] = useState(false);
  const [adminEmail, setAdminEmail] = useState('admin@municipality.gov.in');
  const [adminPassword, setAdminPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRoleTab(initialMode);
    setError(null);
  }, [initialMode, open]);

  useEffect(() => {
    if (!open || roleTab !== 'admin') return;
    void fetchAdminStatus()
      .then((res) => {
        setRequiresAdminClaim(res.requiresClaim);
        setAdminEmail(res.adminEmail);
      })
      .catch(() => {
        // Ignore status probe error
      });
  }, [open, roleTab]);

  const handleCitizenEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session = isRegister
        ? await registerCitizen({ fullName, email, password, phone })
        : await loginWithEmail(email, password);
      onSuccess(session);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await requestPhoneOtp(phone, fullName || 'Citizen User');
      setOtpSent(true);
      setPreviewOtp(res.previewCode || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session = await verifyPhoneOtp(phone, otpCode);
      onSuccess(session);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session = requiresAdminClaim
        ? await claimAdminPassword(adminPassword)
        : await loginAdmin(adminEmail, adminPassword);
      onSuccess(session);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Account Sign In"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-red-950/55 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border-4 border-red-600 bg-white text-slate-900 shadow-2xl shadow-red-950/35"
          >
            {/* Bold Red Pop-Up Authorization Header */}
            <div className="px-6 py-4 bg-red-600 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <KarnatakaNagaraSabeLogo size={42} lightText compact />
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold text-white truncate">
                    {roleTab === 'admin'
                      ? 'ಮಹಾನಗರ ಪಾಲಿಕೆ · Mahanagara Palike Auth'
                      : 'Citizen Portal Access'}
                  </h2>
                  <p className="text-xs text-red-100 truncate">
                    {roleTab === 'admin'
                      ? 'Govt of Karnataka Authorized Officer & Admin'
                      : 'Phone OTP or Email & Password'}
                  </p>
                </div>
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.94 }}
                onClick={onClose}
                aria-label="Close sign in modal"
                className="p-2 rounded-lg bg-white text-red-600 hover:bg-red-50 shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </motion.button>
            </div>

            <div className="p-6 space-y-5 bg-white">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl border border-red-200 bg-red-50/70">
                <button
                  type="button"
                  onClick={() => {
                    setRoleTab('citizen');
                    setError(null);
                  }}
                  className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                    roleTab === 'citizen'
                      ? 'bg-red-600 text-white shadow-sm'
                      : 'text-red-700 hover:bg-red-100'
                  }`}
                >
                  Citizen Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRoleTab('admin');
                    setError(null);
                  }}
                  className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                    roleTab === 'admin'
                      ? 'bg-red-600 text-white shadow-sm'
                      : 'text-red-700 hover:bg-red-100'
                  }`}
                >
                  Municipal Admin
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-300 text-xs font-semibold text-red-700"
                >
                  {error}
                </div>
              )}

              {roleTab === 'citizen' ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setCitizenMethod('email');
                        setError(null);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors ${
                        citizenMethod === 'email'
                          ? 'border-red-600 bg-red-50 text-red-700 font-semibold shadow-xs'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      <Mail className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
                      <span>Email &amp; Password</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCitizenMethod('otp');
                        setError(null);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors ${
                        citizenMethod === 'otp'
                          ? 'border-red-600 bg-red-50 text-red-700 font-semibold shadow-xs'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      <Phone className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
                      <span>Phone + OTP</span>
                    </button>
                  </div>

                  {citizenMethod === 'email' ? (
                    <form onSubmit={handleCitizenEmailSubmit} className="space-y-3">
                      {isRegister && (
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Full Name
                          </label>
                          <input
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="e.g. Karthik Rao"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-red-200 bg-white text-sm text-slate-900"
                          />
                        </div>
                      )}
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Email Address
                        </label>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="citizen@example.in"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-red-200 bg-white text-sm text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Password (min 8 chars)
                        </label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-red-200 bg-white text-sm text-slate-900"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors"
                      >
                        {loading
                          ? 'Authenticating...'
                          : isRegister
                          ? 'Create Citizen Account'
                          : 'Sign In'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsRegister((v) => !v)}
                        className="w-full text-center text-xs text-red-600 hover:underline pt-1 font-medium"
                      >
                        {isRegister
                          ? 'Already have an account? Sign in'
                          : 'New to Swachh Nagar? Register citizen account'}
                      </button>
                    </form>
                  ) : !otpSent ? (
                    <form onSubmit={handleRequestOtp} className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Your Name
                        </label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Asha Kulkarni"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-red-200 bg-white text-sm text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Mobile Number
                        </label>
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98450 00000"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-red-200 bg-white text-sm font-mono text-slate-900"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors"
                      >
                        {loading ? 'Sending OTP...' : 'Send 6-Digit OTP'}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyOtp} className="space-y-3">
                      {previewOtp && (
                        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                          Preview OTP for <span className="font-mono">{phone}</span>:{' '}
                          <strong className="font-mono text-sm">{previewOtp}</strong>
                        </div>
                      )}
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Enter 6-Digit OTP
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          placeholder="123456"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-red-200 bg-white text-sm font-mono tracking-widest text-slate-900"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors"
                      >
                        {loading ? 'Verifying...' : 'Verify & Sign In'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOtpSent(false)}
                        className="w-full text-center text-xs text-red-600 hover:underline"
                      >
                        Change mobile number
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                <form onSubmit={handleAdminSubmit} className="space-y-3.5">
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-center gap-3 text-xs text-red-900">
                    <KarnatakaNagaraSabeLogo size={42} />
                    <div className="space-y-0.5">
                      <p className="font-bold text-red-700 flex items-center gap-1">
                        <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Govt of Karnataka · ಮಹಾನಗರ ಪಾಲಿಕೆ</span>
                      </p>
                      <p className="text-red-800/85 leading-snug">
                        {requiresAdminClaim
                          ? 'First-run setup: choose a strong password (min 8 chars) to claim the Municipal Super Admin account.'
                          : 'Sign in with admin@municipality.gov.in or a provisioned officer credential.'}
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Municipal Admin Email
                    </label>
                    <input
                      type="email"
                      required
                      readOnly={requiresAdminClaim}
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-red-200 bg-white text-sm font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {requiresAdminClaim ? 'Set Super Admin Password' : 'Password'}
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-red-600 absolute left-3 top-3" aria-hidden="true" />
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-red-200 bg-white text-sm text-slate-900"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors"
                  >
                    {loading
                      ? 'Verifying Seal...'
                      : requiresAdminClaim
                      ? 'Claim & Open Admin Console'
                      : 'Authorize & Open Admin Console'}
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
