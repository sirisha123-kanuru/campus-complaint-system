import {
  BarChart3,
  Building2,
  ClipboardList,
  LayoutDashboard,
  Map,
  Pencil,
  PlusCircle,
  X,
} from 'lucide-react';
import { AppView, StudentProfile, UserRole } from '../types/complaint';
import { CAMPUS_ASSETS } from '../data/seedComplaints';
import { ComplaintImage } from './ComplaintImage';

interface SidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  role: UserRole;
  onChangeRole: (role: UserRole) => void;
  studentProfile: StudentProfile;
  onEditProfile: () => void;
  openCount: number;
  isConnected: boolean;
  connectedClients: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: AppView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'queue', label: 'Complaints', icon: ClipboardList },
  { id: 'submit', label: 'Submit Report', icon: PlusCircle },
  { id: 'map', label: 'Campus Map', icon: Map },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'departments', label: 'Departments', icon: Building2 },
];

export function Sidebar({
  activeView,
  onSelectView,
  role,
  onChangeRole,
  studentProfile,
  onEditProfile,
  openCount,
  isConnected,
  connectedClients,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const roleMeta: Record<UserRole, { label: string; person: string; sub: string }> = {
    student: {
      label: 'Student',
      person: studentProfile.name,
      sub: studentProfile.id,
    },
    staff: {
      label: 'Staff',
      person: 'Vikram Deshmukh',
      sub: 'IT & Network Services',
    },
    admin: {
      label: 'Admin',
      person: 'Dr. Aris Rahman',
      sub: 'Dean of Student Affairs',
    },
  };

  const activeProfile = roleMeta[role];

  const handleNav = (view: AppView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-[#0F1623]">
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-6 dark:border-slate-800">
        <button
          type="button"
          onClick={() => handleNav('overview')}
          className="text-left text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded dark:text-slate-100"
        >
          CampusDesk
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3 py-5">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleNav(id)}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                isActive
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </span>
              {id === 'queue' && openCount > 0 && (
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {openCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4 dark:border-slate-800">
        <div className="mb-3 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span
              className={`h-2 w-2 rounded-full ${
                isConnected ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
              aria-hidden="true"
            />
            {isConnected ? 'Live sync' : 'Reconnecting'}
          </span>
          {isConnected && (
            <span className="font-mono tabular-nums">
              {connectedClients} {connectedClients === 1 ? 'viewer' : 'viewers'}
            </span>
          )}
        </div>

        <div className="mb-3">
          <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Workspace role
          </p>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
            {(['student', 'staff', 'admin'] as UserRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onChangeRole(r)}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  role === r
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {roleMeta[r].label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2">
          <div className="flex min-w-0 items-center gap-3">
            {role === 'admin' ? (
              <ComplaintImage
                src={CAMPUS_ASSETS.adminAvatar}
                alt={activeProfile.person}
                className="h-9 w-9 shrink-0 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white dark:bg-slate-700">
                {activeProfile.person
                  .split(' ')
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                {activeProfile.person}
              </p>
              <p className="truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                {activeProfile.sub}
              </p>
            </div>
          </div>

          {role === 'student' && (
            <button
              type="button"
              onClick={() => {
                onEditProfile();
                onCloseMobile();
              }}
              aria-label="Edit student profile"
              title="Edit student profile"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 lg:block dark:border-slate-800">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64 max-w-[82vw] border-r border-slate-200 dark:border-slate-800">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
