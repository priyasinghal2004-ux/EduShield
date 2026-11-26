import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { UserPlus } from 'lucide-react';
import { createUserAccount, extractErrorMessage, fetchUsers } from '../lib/api.ts';
import type { AuthUser, UserRole } from '../types/index.ts';

export function UsersView() {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('Teacher');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchUsers();
      setUsers(list);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load school staff accounts.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const created = await createUserAccount({ name, email, password, role });
      setNotice(`Created ${created.role} account for ${created.email}.`);
      setName('');
      setEmail('');
      setPassword('');
      await loadUsers();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create staff account.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#0F2454]">Staff &amp; Role Access</h1>
        <p className="text-sm text-[#4B638E] mt-0.5">
          Manage School Administrator, Principal, Class Teacher, and Subject Teacher portal logins.
        </p>
      </div>

      {notice && (
        <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-sm font-medium text-[#1D4ED8]">
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#DC2626]"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white border border-[#E5ECF8] rounded-2xl p-5 h-fit shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <h2 className="text-base font-bold text-[#0F2454]">Add Teacher or Admin Account</h2>
          <p className="text-xs text-[#64789C] mt-0.5 mb-4">
            Teachers can manage students, run risk predictions, and log interventions. School
            Administrators can also delete student records and manage staff accounts.
          </p>

          <form onSubmit={handleCreateUser} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#35507D] mb-1">Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mrs. Sunita Verma"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] placeholder:text-[#8496B7] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#35507D] mb-1">
                School Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teacher@school.edu.in"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] placeholder:text-[#8496B7] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#35507D] mb-1">Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] placeholder:text-[#8496B7] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#35507D] mb-1">Portal Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#DCE6F7] bg-[#F8FAFF] text-[#0F2454] focus:outline-none focus:ring-2 focus:ring-[#1D6FF2] focus:bg-white"
              >
                <option value="Teacher">Teacher (Class / Subject Teacher)</option>
                <option value="Admin">School Administrator / Principal</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#145AE8] to-[#0B46C8] hover:from-[#1D6FF2] hover:to-[#145AE8] disabled:opacity-60 rounded-xl cursor-pointer transition-all shadow-xs"
            >
              <UserPlus className="w-4 h-4" />
              <span>{submitting ? 'Creating Account...' : 'Create Staff Account'}</span>
            </button>
          </form>
        </div>

        <div className="lg:col-span-8 bg-white border border-[#E5ECF8] rounded-2xl overflow-hidden shadow-[0_2px_10px_rgba(15,36,84,0.03)]">
          <div className="px-5 py-4 border-b border-[#EEF3FB]">
            <h2 className="text-base font-bold text-[#0F2454]">Registered School Staff</h2>
            <p className="text-xs text-[#64789C] mt-0.5">Stored in MongoDB users collection</p>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              <div className="h-10 bg-[#EFF4FC] rounded animate-pulse" />
              <div className="h-10 bg-[#EFF4FC] rounded animate-pulse" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAFF] border-b border-[#EEF3FB] text-[#64789C]">
                    <th className="py-2.5 px-4 font-semibold">Name</th>
                    <th className="py-2.5 px-3 font-semibold">Email</th>
                    <th className="py-2.5 px-3 font-semibold">Role</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3FB]">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-[#F7FAFF] transition-colors">
                      <td className="py-3 px-4 font-semibold text-[#0F2454]">{u.name}</td>
                      <td className="py-3 px-3 text-[#4B638E] font-mono-tabular">{u.email}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                            u.role === 'Admin'
                              ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]'
                              : 'border-[#E2EAF8] bg-[#F8FAFF] text-[#4B638E]'
                          }`}
                        >
                          {u.role === 'Admin' ? 'School Administrator' : 'Teacher'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-[#64789C]">
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
