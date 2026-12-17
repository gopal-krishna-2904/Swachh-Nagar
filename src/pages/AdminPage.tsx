import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  Shield,
  Users,
  CheckCircle2,
  X,
  Upload,
  ArrowUpDown,
} from 'lucide-react';
import {
  Complaint,
  ComplaintStatus,
  Department,
  OfficerAccount,
  UserRole,
} from '../types/civic';
import { useAppContext } from '../theme/ThemeContext';
import { TRANSLATIONS } from '../data/i18n';
import { CIVIC_CATEGORIES } from '../data/seedComplaints';
import { LeafletMap } from '../components/LeafletMap';
import { StatusInlineLabel } from '../components/CategoryVisual';
import { KarnatakaNagaraSabeLogo } from '../components/CivicLogos';
import { CitySearchInput } from '../components/CitySearchInput';
import {
  adminUpdateComplaint,
  createSubOfficer,
  fetchAdminMeta,
} from '../services/civicApi';
import { processCivicAttachment } from '../utils/imageCompression';

interface AdminPageProps {
  complaints: Complaint[];
  onRefresh: () => Promise<void>;
  onOpenAdminLogin: () => void;
}

export function AdminPage({
  complaints,
  onRefresh,
  onOpenAdminLogin,
}: AdminPageProps) {
  const { language, session } = useAppContext();
  const t = TRANSLATIONS[language];

  const isStaff =
    session?.role === UserRole.ADMIN || session?.role === UserRole.OFFICER;

  const [departments, setDepartments] = useState<Department[]>([]);
  const [officers, setOfficers] = useState<OfficerAccount[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | ComplaintStatus>('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [sortField, setSortField] = useState<'createdAt' | 'upvotes' | 'city'>('createdAt');
  const [sortAsc, setSortAsc] = useState(false);

  // Selected complaint detail modal
  const [editing, setEditing] = useState<Complaint | null>(null);
  const [nextStatus, setNextStatus] = useState<ComplaintStatus>(ComplaintStatus.VERIFIED);
  const [remark, setRemark] = useState('');
  const [assignedDepartment, setAssignedDepartment] = useState('');
  const [assignedOfficer, setAssignedOfficer] = useState('');
  const [afterImageDataUrl, setAfterImageDataUrl] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Create Sub-Officer form
  const [showOfficerModal, setShowOfficerModal] = useState(false);
  const [offName, setOffName] = useState('');
  const [offEmail, setOffEmail] = useState('');
  const [offPassword, setOffPassword] = useState('');
  const [offDept, setOffDept] = useState('PWD Roads & Infrastructure');
  const [offCity, setOffCity] = useState('Shivamogga');
  const [offError, setOffError] = useState<string | null>(null);

  useEffect(() => {
    if (!isStaff || !session?.token) return;
    void fetchAdminMeta(session.token)
      .then((res) => {
        setDepartments(res.departments);
        setOfficers(res.officers);
      })
      .catch(() => {
        // Ignore fetch errors
      });
  }, [isStaff, session?.token]);

  const sortedRows = useMemo(() => {
    const cityQ = cityFilter.trim().toLowerCase();
    const list = complaints.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (cityFilter !== 'all' && cityQ) {
        const matchesCity =
          c.city.toLowerCase().includes(cityQ) ||
          c.ward.toLowerCase().includes(cityQ) ||
          c.address.toLowerCase().includes(cityQ);
        if (!matchesCity) return false;
      }
      return true;
    });
    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'upvotes') cmp = a.upvotes - b.upvotes;
      else if (sortField === 'city') cmp = a.city.localeCompare(b.city);
      else cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return sortAsc ? cmp : -cmp;
    });
    return list;
  }, [complaints, statusFilter, cityFilter, sortField, sortAsc]);

  const stats = useMemo(() => {
    const total = complaints.length;
    const pending = complaints.filter(
      (c) =>
        c.status === ComplaintStatus.RECEIVED ||
        c.status === ComplaintStatus.VERIFIED ||
        c.status === ComplaintStatus.IN_PROGRESS
    ).length;
    const resolved = complaints.filter((c) => c.status === ComplaintStatus.RESOLVED).length;
    return { total, pending, resolved, avgTime: '31.5 hrs' };
  }, [complaints]);

  if (!isStaff) {
    return (
      <div className="max-w-lg mx-auto my-12 rounded-2xl border-2 border-red-600/35 dark:border-red-500/35 bg-white dark:bg-[#111520] p-8 text-center space-y-5 shadow-lg">
        <div className="flex flex-col items-center gap-3">
          <KarnatakaNagaraSabeLogo size={76} />
        </div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
          ಮಹಾನಗರ ಪಾಲಿಕೆ · Mahanagara Palike Authorization Required
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Access exact geo-coordinates across Karnataka cities &amp; villages, department dispatching, CSV exports, and resolution proof uploads using the Super Admin account (<span className="font-mono">admin@municipality.gov.in</span>) or an officer login.
        </p>
        <button
          type="button"
          onClick={onOpenAdminLogin}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors"
        >
          <Shield className="w-4 h-4" aria-hidden="true" />
          <span>Authorize as Municipal Admin</span>
        </button>
      </div>
    );
  }

  const openManageModal = (c: Complaint) => {
    setEditing(c);
    setNextStatus(c.status);
    setRemark('');
    setAssignedDepartment(c.assignedDepartment || 'PWD Roads & Infrastructure');
    setAssignedOfficer(c.assignedOfficer || '');
    setAfterImageDataUrl(undefined);
    setModalError(null);
  };

  const handleAfterPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await processCivicAttachment(file, false);
      setAfterImageDataUrl(processed.dataUrl);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Invalid photo upload');
    }
  };

  const handleSaveUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !session?.token) return;
    setSaving(true);
    setModalError(null);
    try {
      await adminUpdateComplaint(
        editing.id,
        {
          status: nextStatus,
          remark: remark.trim() || `Updated to ${nextStatus}`,
          assignedDepartment,
          assignedOfficer,
          afterImageDataUrl,
        },
        session.token
      );
      await onRefresh();
      setEditing(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to update ticket');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Complaint ID',
      'Title',
      'Category',
      'City',
      'Ward',
      'Exact Address',
      'Latitude',
      'Longitude',
      'Status',
      'Upvotes',
      'Department',
      'Officer',
      'Created At',
    ];
    const escapeCell = (val: unknown) =>
      `"${String(val ?? '').replace(/"/g, '""')}"`;

    const lines = [
      headers.map(escapeCell).join(','),
      ...sortedRows.map((r) =>
        [
          r.id,
          r.title,
          r.category,
          r.city,
          r.ward,
          r.address,
          r.latitude,
          r.longitude,
          r.status,
          r.upvotes,
          r.assignedDepartment || '',
          r.assignedOfficer || '',
          r.createdAt,
        ]
          .map(escapeCell)
          .join(',')
      ),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `swachh-nagar-complaints-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateOfficer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.token) return;
    setOffError(null);
    try {
      const created = await createSubOfficer(
        {
          fullName: offName,
          email: offEmail,
          password: offPassword,
          department: offDept,
          city: offCity,
        },
        session.token
      );
      setOfficers((prev) => [created, ...prev]);
      setShowOfficerModal(false);
      setOffName('');
      setOffEmail('');
      setOffPassword('');
    } catch (err) {
      setOffError(err instanceof Error ? err.message : 'Could not create officer');
    }
  };

  return (
    <div className="space-y-8 pb-20 md:pb-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <KarnatakaNagaraSabeLogo size={54} />
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-50">
              {t.adminHeading}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
              {t.adminSubheading}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {session?.role === UserRole.ADMIN && (
            <button
              type="button"
              onClick={() => setShowOfficerModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-red-600/30 bg-white dark:bg-[#111520] text-red-700 dark:text-red-400 text-xs font-semibold hover:border-red-600"
            >
              <Users className="w-4 h-4 text-red-600" aria-hidden="true" />
              <span>Add Sub-Officer</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Complaints', value: stats.total },
          { label: 'Pending / Active', value: stats.pending },
          { label: 'Resolved', value: stats.resolved },
          { label: 'Avg Resolution Time', value: stats.avgTime },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#111520] p-5"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {s.label}
            </p>
            <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
              {s.value}
            </p>
          </div>
        ))}
      </section>

      {/* Interactive Exact-Coordinate Map + Departments */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
              Exact Municipal Incident Map
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Click any pin to review & update status
            </span>
          </div>
          <LeafletMap
            center={[13.45, 76.55]}
            zoom={8}
            complaints={sortedRows}
            heightClass="h-80"
            onSelectComplaint={openManageModal}
          />
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#111520] p-5 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
            Departments & Officers ({officers.length})
          </h2>
          <div className="space-y-2.5 max-h-68 overflow-y-auto pr-1">
            {departments.map((d) => (
              <div
                key={d.id}
                className="p-3 rounded-xl border border-slate-900/5 dark:border-white/10 bg-[#FAFAFC] dark:bg-[#181E2E]"
              >
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {d.name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Lead: {d.headOfficer} · {d.cityScope}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sortable & Filterable Data Table */}
      <section className="rounded-2xl border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#111520] overflow-hidden">
        <div className="p-4 border-b border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
            All Civic Tickets ({sortedRows.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <CitySearchInput
              value={cityFilter}
              onChange={setCityFilter}
              allowAll
              placeholder="Search any city or village..."
              ariaLabel="Filter table by city or village"
              className="w-56"
            />

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | ComplaintStatus)
              }
              aria-label="Filter table by status"
              className="px-3 py-1.5 rounded-lg border border-slate-900/10 dark:border-white/10 bg-[#FAFAFC] dark:bg-[#181E2E] text-xs"
            >
              <option value="all">All Statuses</option>
              <option value={ComplaintStatus.RECEIVED}>Submitted</option>
              <option value={ComplaintStatus.VERIFIED}>Verified</option>
              <option value={ComplaintStatus.IN_PROGRESS}>In Progress</option>
              <option value={ComplaintStatus.RESOLVED}>Resolved</option>
              <option value={ComplaintStatus.REJECTED}>Rejected</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-900/10 dark:border-white/10 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-[#FAFAFC] dark:bg-[#181E2E]">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Issue & Exact Spot</th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => {
                      setSortField('city');
                      setSortAsc((v) => !v);
                    }}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>City</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => {
                      setSortField('upvotes');
                      setSortAsc((v) => !v);
                    }}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Upvotes</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/5 dark:divide-white/5 text-sm">
              {sortedRows.map((row) => {
                const cat = CIVIC_CATEGORIES.find((c) => c.id === row.category);
                return (
                  <tr
                    key={row.id}
                    className="hover:bg-[#FAFAFC] dark:hover:bg-[#181E2E]/60 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {row.id}
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                        {cat?.icon} {row.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {row.address}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {row.city}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                      {row.assignedDepartment || 'Unassigned'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-800 dark:text-slate-200">
                      {row.upvotes}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusInlineLabel status={row.status} language={language} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openManageModal(row)}
                        className="px-3 py-1.5 rounded-lg border border-slate-900/10 dark:border-white/10 text-xs font-semibold hover:border-indigo-500/50 text-indigo-600 dark:text-indigo-400"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Red Pop-Up Modal: Update Status & Upload Resolution Proof */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Manage ${editing.id}`}
        >
          <div
            onClick={() => setEditing(null)}
            className="fixed inset-0 bg-red-950/55 backdrop-blur-sm"
          />
          <form
            onSubmit={handleSaveUpdate}
            className="relative z-10 w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden rounded-2xl border-4 border-red-600 bg-white text-slate-900 shadow-2xl shadow-red-950/35"
          >
            {/* Red Pop-Up Header + Original Govt of Karnataka Logo (ಮಹಾನಗರ ಪಾಲಿಕೆ) */}
            <div className="px-5 py-3.5 bg-red-600 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <KarnatakaNagaraSabeLogo size={38} lightText compact />
                <div className="min-w-0">
                  <p className="font-mono text-xs font-bold text-red-100">
                    {editing.id} · {editing.city}
                  </p>
                  <h3 className="font-display text-base font-bold text-white truncate">
                    {editing.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg bg-white text-red-600 hover:bg-red-50 shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="p-3 rounded-xl border border-red-200 bg-red-50/70 text-xs text-slate-700 space-y-1">
                <p>
                  <strong className="text-red-700">Exact Spot:</strong> {editing.address} ({editing.latitude.toFixed(5)},{' '}
                  {editing.longitude.toFixed(5)})
                </p>
                <p>
                  <strong className="text-red-700">Reporter:</strong> {editing.reporterName}{' '}
                  {editing.reporterPhone ? `· ${editing.reporterPhone}` : ''}
                </p>
              </div>

              {modalError && (
                <p className="text-xs text-red-600 font-semibold">{modalError}</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Workflow Status</label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as ComplaintStatus)}
                    className="w-full px-3 py-2 rounded-xl border border-red-200 bg-white text-sm text-slate-900"
                  >
                    <option value={ComplaintStatus.RECEIVED}>Submitted (Received)</option>
                    <option value={ComplaintStatus.VERIFIED}>Verified</option>
                    <option value={ComplaintStatus.IN_PROGRESS}>In Progress</option>
                    <option value={ComplaintStatus.RESOLVED}>Resolved</option>
                    <option value={ComplaintStatus.REJECTED}>Rejected</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Assign Department</label>
                  <select
                    value={assignedDepartment}
                    onChange={(e) => setAssignedDepartment(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-red-200 bg-white text-sm text-slate-900"
                  >
                    {CIVIC_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.department}>
                        {c.department}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Assign Field Officer</label>
                <input
                  type="text"
                  value={assignedOfficer}
                  onChange={(e) => setAssignedOfficer(e.target.value)}
                  placeholder="e.g. Raghavendra Kulkarni"
                  className="w-full px-3 py-2 rounded-xl border border-red-200 bg-white text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Official Audit Remark</label>
                <textarea
                  rows={3}
                  required
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  placeholder="Document inspection findings, crew dispatch, or resolution confirmation..."
                  className="w-full px-3 py-2 rounded-xl border border-red-200 bg-white text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Upload AFTER Photo (Resolution Proof)
                </label>
                <label className="flex items-center justify-center gap-2 p-3 rounded-xl border border-dashed border-red-400 bg-red-50/40 cursor-pointer text-xs font-semibold text-red-700 hover:bg-red-50">
                  <Upload className="w-4 h-4 text-red-600" aria-hidden="true" />
                  <span>
                    {afterImageDataUrl
                      ? 'After-resolution photo attached'
                      : 'Choose compressed AFTER proof image'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleAfterPhoto}
                    className="hidden"
                  />
                </label>
                {afterImageDataUrl && (
                  <div className="mt-2 flex items-center gap-2 text-xs text-emerald-600">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Ready to publish in Before/After slider</span>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 rounded-xl border border-red-300 bg-white text-red-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                >
                  {saving ? 'Logging Update...' : 'Authorize & Save Audit'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Red Pop-Up Modal: Create Sub-Officer */}
      {showOfficerModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Create Sub-Officer Account"
        >
          <div
            onClick={() => setShowOfficerModal(false)}
            className="fixed inset-0 bg-red-950/55 backdrop-blur-sm"
          />
          <form
            onSubmit={handleCreateOfficer}
            className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border-4 border-red-600 bg-white text-slate-900 shadow-2xl shadow-red-950/35"
          >
            <div className="px-5 py-3.5 bg-red-600 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <KarnatakaNagaraSabeLogo size={36} lightText compact />
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Authorize Sub-Officer Account
                  </h3>
                  <p className="text-[11px] text-red-100">
                    ಮಹಾನಗರ ಪಾಲಿಕೆ · Mahanagara Palike Staff Provisioning
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowOfficerModal(false)}
                aria-label="Close officer modal"
                className="p-1.5 rounded-lg bg-white text-red-600 hover:bg-red-50"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              {offError && (
                <p className="text-xs text-red-600 font-semibold">{offError}</p>
              )}

              <input
                type="text"
                required
                value={offName}
                onChange={(e) => setOffName(e.target.value)}
                placeholder="Officer Full Name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-red-200 bg-white text-sm text-slate-900"
              />
              <input
                type="email"
                required
                value={offEmail}
                onChange={(e) => setOffEmail(e.target.value)}
                placeholder="officer@municipality.gov.in"
                className="w-full px-3.5 py-2.5 rounded-xl border border-red-200 bg-white text-sm text-slate-900"
              />
              <input
                type="password"
                required
                minLength={8}
                value={offPassword}
                onChange={(e) => setOffPassword(e.target.value)}
                placeholder="Initial Password (min 8 chars)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-red-200 bg-white text-sm text-slate-900"
              />
              <select
                value={offDept}
                onChange={(e) => setOffDept(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-red-200 bg-white text-sm text-slate-900"
              >
                {CIVIC_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.department}>
                    {c.department}
                  </option>
                ))}
              </select>
              <CitySearchInput
                value={offCity}
                onChange={setOffCity}
                placeholder="Search or enter city / village..."
                ariaLabel="Officer jurisdiction city or village"
              />

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold"
              >
                Provision Officer Account
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
