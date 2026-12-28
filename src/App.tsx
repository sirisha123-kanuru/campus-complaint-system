import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Menu, Moon, Plus, Sun, X } from 'lucide-react';
import {
  AppView,
  Complaint,
  ComplaintCategory,
  ComplaintFilters,
  ComplaintPriority,
  ComplaintStatus,
  StudentProfile,
  UserRole,
} from './types/complaint';
import {
  formatRelativeTime,
  getOrCreateVoterId,
  getSlaInfo,
  loadStudentProfile,
  loadTheme,
  saveStudentProfile,
  saveTheme,
} from './utils/storage';
import {
  addCommentApi,
  bulkDeleteApi,
  bulkUpdateStatusApi,
  clearAllComplaintsApi,
  createComplaintApi,
  CreateComplaintPayload,
  deleteComplaintApi,
  fetchComplaints,
  importComplaintsApi,
  patchComplaintApi,
  submitFeedbackApi,
  toggleUpvoteApi,
} from './utils/api';
import { Sidebar } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { ComplaintsQueueView } from './components/ComplaintsQueueView';
import { SubmitComplaintView } from './components/SubmitComplaintView';
import { CampusMapView } from './components/CampusMapView';
import { AnalyticsView } from './components/AnalyticsView';
import { DepartmentsView } from './components/DepartmentsView';
import { ComplaintDrawer } from './components/ComplaintDrawer';

const DEFAULT_FILTERS: ComplaintFilters = {
  search: '',
  status: 'All',
  category: 'All',
  priority: 'All',
  departmentId: 'All',
  sortBy: 'newest',
  onlyMyReports: false,
};

const VIEW_TITLES: Record<AppView, string> = {
  overview: 'Overview',
  queue: 'Complaints Queue',
  submit: 'Submit Report',
  map: 'Campus Map',
  analytics: 'Analytics',
  departments: 'Departments',
};

function upsertComplaint(list: Complaint[], incoming: Complaint): Complaint[] {
  const exists = list.some((c) => c.id === incoming.id);
  if (!exists) return [incoming, ...list];
  return list.map((c) => (c.id === incoming.id ? incoming : c));
}

export default function App() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const [connectedClients, setConnectedClients] = useState(1);

  const [activeView, setActiveView] = useState<AppView>('overview');
  const [role, setRole] = useState<UserRole>('student');
  const [studentProfile, setStudentProfile] = useState<StudentProfile>(() =>
    loadStudentProfile()
  );
  const [voterId] = useState<string>(() => getOrCreateVoterId());

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileDraft, setProfileDraft] = useState<StudentProfile>(studentProfile);

  const [filters, setFilters] = useState<ComplaintFilters>(DEFAULT_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [toast, setToast] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState<string[]>([]);
  const [submitPreset, setSubmitPreset] = useState<{
    location?: string;
    category?: ComplaintCategory;
  }>({});

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const actorName =
    role === 'student'
      ? studentProfile.name
      : role === 'staff'
      ? 'Vikram Deshmukh'
      : 'Dr. Aris Rahman';

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 3200);
  };

  // Initial load + Real-time Server-Sent Events subscription
  useEffect(() => {
    let active = true;

    const loadInitial = async () => {
      try {
        const data = await fetchComplaints();
        if (!active) return;
        setComplaints(data.complaints);
        setConnectedClients(data.connectedClients);
      } catch (err) {
        console.error('Failed to load complaints:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadInitial();

    const es = new EventSource('/api/events');

    es.addEventListener('connected', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          connectedClients?: number;
        };
        if (typeof data.connectedClients === 'number') {
          setConnectedClients(data.connectedClients);
        }
      } catch {
        // Ignore parse issues
      }
      setIsConnected(true);
      // Re-sync full authoritative list after reconnect
      void fetchComplaints()
        .then((res) => {
          if (active) {
            setComplaints(res.complaints);
            setConnectedClients(res.connectedClients);
          }
        })
        .catch(() => {});
    });

    es.addEventListener('presence:update', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          connectedClients?: number;
        };
        if (typeof data.connectedClients === 'number') {
          setConnectedClients(data.connectedClients);
        }
      } catch {
        // Ignore parse issues
      }
    });

    es.addEventListener('complaint:created', (ev) => {
      try {
        const created = JSON.parse((ev as MessageEvent).data) as Complaint;
        setComplaints((prev) => upsertComplaint(prev, created));
      } catch {
        // Ignore malformed event
      }
    });

    es.addEventListener('complaint:updated', (ev) => {
      try {
        const updated = JSON.parse((ev as MessageEvent).data) as Complaint;
        setComplaints((prev) => upsertComplaint(prev, updated));
      } catch {
        // Ignore malformed event
      }
    });

    es.addEventListener('complaint:deleted', (ev) => {
      try {
        const { id } = JSON.parse((ev as MessageEvent).data) as { id: string };
        setComplaints((prev) => prev.filter((c) => c.id !== id));
        setSelectedId((cur) => (cur === id ? null : cur));
      } catch {
        // Ignore malformed event
      }
    });

    es.addEventListener('complaints:bulk_updated', (ev) => {
      try {
        const list = JSON.parse((ev as MessageEvent).data) as Complaint[];
        setComplaints((prev) => {
          let next = prev;
          for (const item of list) {
            next = upsertComplaint(next, item);
          }
          return next;
        });
      } catch {
        // Ignore malformed event
      }
    });

    es.addEventListener('complaints:bulk_deleted', (ev) => {
      try {
        const { ids } = JSON.parse((ev as MessageEvent).data) as { ids: string[] };
        const idSet = new Set(ids);
        setComplaints((prev) => prev.filter((c) => !idSet.has(c.id)));
        setSelectedId((cur) => (cur && idSet.has(cur) ? null : cur));
      } catch {
        // Ignore malformed event
      }
    });

    es.addEventListener('complaints:replaced', (ev) => {
      try {
        const nextList = JSON.parse((ev as MessageEvent).data) as Complaint[];
        setComplaints(Array.isArray(nextList) ? nextList : []);
        setSelectedId(null);
      } catch {
        // Ignore malformed event
      }
    });

    es.onerror = () => {
      setIsConnected(false);
    };

    return () => {
      active = false;
      es.close();
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedId(null);
        setMobileMenuOpen(false);
        setNotifOpen(false);
        setProfileModalOpen(false);
      }
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        if (activeView === 'queue') {
          e.preventDefault();
          searchInputRef.current?.focus();
        }
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [activeView]);

  const notifications = useMemo(() => {
    const alerts: {
      id: string;
      ticketId: string;
      title: string;
      detail: string;
      timestamp: string;
      urgent: boolean;
    }[] = [];

    for (const c of complaints) {
      if (c.status !== 'Resolved' && c.status !== 'Closed') {
        const sla = getSlaInfo(c);
        if (c.status === 'Escalated' || sla.state === 'overdue') {
          alerts.push({
            id: `sla-${c.id}`,
            ticketId: c.id,
            title: `${c.id} requires attention`,
            detail: `${c.status} · ${sla.label}`,
            timestamp: c.updatedAt,
            urgent: true,
          });
        } else if (sla.state === 'due-soon') {
          alerts.push({
            id: `due-${c.id}`,
            ticketId: c.id,
            title: `${c.id} SLA due soon`,
            detail: sla.label,
            timestamp: c.updatedAt,
            urgent: false,
          });
        }
      }
      const latest = c.timeline[c.timeline.length - 1];
      if (latest && (role !== 'student' || latest.type !== 'internal')) {
        alerts.push({
          id: `tl-${latest.id}`,
          ticketId: c.id,
          title: `${latest.author} on ${c.id}`,
          detail: latest.message,
          timestamp: latest.timestamp,
          urgent: false,
        });
      }
    }

    return alerts
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 8);
  }, [complaints, role]);

  const unreadCount = notifications.filter((n) => !readNotifIds.includes(n.id)).length;
  const selectedComplaint = complaints.find((c) => c.id === selectedId) ?? null;
  const openCount = complaints.filter(
    (c) => c.status !== 'Resolved' && c.status !== 'Closed'
  ).length;

  const handleCreateComplaint = async (payload: CreateComplaintPayload): Promise<Complaint> => {
    const created = await createComplaintApi(payload);
    setComplaints((prev) => upsertComplaint(prev, created));
    showToast(`Ticket ${created.id} submitted live.`);
    return created;
  };

  const handleToggleUpvote = (id: string) => {
    void toggleUpvoteApi(id, voterId)
      .then((updated) => {
        setComplaints((prev) => upsertComplaint(prev, updated));
      })
      .catch(() => showToast('Could not update vote. Please retry.'));
  };

  const handleUpdateStatus = (
    id: string,
    status: ComplaintStatus,
    resolutionSummary?: string
  ) => {
    void patchComplaintApi(id, {
      status,
      resolutionSummary,
      actor: actorName,
      role,
    })
      .then((updated) => {
        setComplaints((prev) => upsertComplaint(prev, updated));
        showToast(`${id} marked as ${status}.`);
      })
      .catch(() => showToast('Could not update status. Please retry.'));
  };

  const handleUpdatePriority = (id: string, priority: ComplaintPriority) => {
    void patchComplaintApi(id, {
      priority,
      actor: actorName,
      role,
    })
      .then((updated) => {
        setComplaints((prev) => upsertComplaint(prev, updated));
        showToast(`${id} priority updated to ${priority}.`);
      })
      .catch(() => showToast('Could not update priority. Please retry.'));
  };

  const handleReassignDepartment = (
    id: string,
    departmentId: string,
    assignedTo: string
  ) => {
    void patchComplaintApi(id, {
      departmentId,
      assignedTo,
      actor: actorName,
      role,
    })
      .then((updated) => {
        setComplaints((prev) => upsertComplaint(prev, updated));
        showToast(`${id} reassigned to ${assignedTo}.`);
      })
      .catch(() => showToast('Could not reassign department.'));
  };

  const handleUpdateAssignee = (id: string, assignedTo: string) => {
    void patchComplaintApi(id, {
      assignedTo,
      actor: actorName,
      role,
    })
      .then((updated) => {
        setComplaints((prev) => upsertComplaint(prev, updated));
        showToast(`${id} assigned to ${assignedTo}.`);
      })
      .catch(() => showToast('Could not update assigned officer.'));
  };

  const handleAddComment = (id: string, message: string, isInternal: boolean) => {
    void addCommentApi(id, {
      message,
      author: actorName,
      role,
      isInternal,
    })
      .then((updated) => {
        setComplaints((prev) => upsertComplaint(prev, updated));
        showToast(isInternal ? 'Internal note added.' : 'Comment posted live.');
      })
      .catch(() => showToast('Could not post comment.'));
  };

  const handleSubmitFeedback = (id: string, rating: number, comment: string) => {
    void submitFeedbackApi(id, {
      rating,
      comment,
      author: studentProfile.name,
    })
      .then((updated) => {
        setComplaints((prev) => upsertComplaint(prev, updated));
        showToast(`Thank you for rating ${id}.`);
      })
      .catch(() => showToast('Could not submit feedback.'));
  };

  const handleDeleteComplaint = (id: string) => {
    void deleteComplaintApi(id)
      .then(() => {
        setComplaints((prev) => prev.filter((c) => c.id !== id));
        setSelectedId(null);
        showToast(`Ticket ${id} deleted.`);
      })
      .catch(() => showToast('Could not delete complaint.'));
  };

  const handleBulkUpdateStatus = (ids: string[], status: ComplaintStatus) => {
    void bulkUpdateStatusApi(ids, status, actorName, role)
      .then(() => showToast(`Updated ${ids.length} tickets to ${status}.`))
      .catch(() => showToast('Bulk status update failed.'));
  };

  const handleBulkDelete = (ids: string[]) => {
    void bulkDeleteApi(ids)
      .then(() => showToast(`Deleted ${ids.length} tickets.`))
      .catch(() => showToast('Bulk delete failed.'));
  };

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    const cleaned: StudentProfile = {
      name: profileDraft.name.trim() || studentProfile.name,
      id: profileDraft.id.trim() || studentProfile.id,
      email: profileDraft.email.trim() || studentProfile.email,
    };
    setStudentProfile(cleaned);
    saveStudentProfile(cleaned);
    setProfileModalOpen(false);
    showToast('Student profile saved.');
  };

  const handleNavigate = (view: AppView, statusFilter?: ComplaintStatus | 'All') => {
    setActiveView(view);
    if (statusFilter) {
      setFilters((prev) => ({ ...prev, status: statusFilter }));
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F8F9FB] text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        role={role}
        onChangeRole={(nextRole) => {
          setRole(nextRole);
          showToast(`Switched to ${nextRole} workspace.`);
        }}
        studentProfile={studentProfile}
        onEditProfile={() => {
          setProfileDraft(studentProfile);
          setProfileModalOpen(true);
        }}
        openCount={openCount}
        isConnected={isConnected}
        connectedClients={connectedClients}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-8 dark:border-slate-800 dark:bg-[#0F1623]/95">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-500 sm:inline whitespace-nowrap dark:text-slate-400">
                CampusDesk
              </span>
              <span
                className="hidden text-slate-300 sm:inline dark:text-slate-600"
                aria-hidden="true"
              >
                /
              </span>
              <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                {VIEW_TITLES[activeView]}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Open notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blue-700 px-1 font-mono text-[10px] font-semibold tabular-nums text-white dark:bg-blue-500">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-[#0F1623]">
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Notifications
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setReadNotifIds(notifications.map((n) => n.id))
                        }
                        className="text-[11px] font-medium text-blue-700 hover:underline dark:text-blue-400"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  {notifications.length === 0 ? (
                    <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                      No notifications yet.
                    </div>
                  ) : (
                    <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                      {notifications.map((item) => {
                        const isRead = readNotifIds.includes(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setReadNotifIds((prev) =>
                                prev.includes(item.id) ? prev : [...prev, item.id]
                              );
                              setSelectedId(item.ticketId);
                              setNotifOpen(false);
                            }}
                            className={`block w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                              !isRead ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span
                                className={`font-medium ${
                                  item.urgent
                                    ? 'text-red-700 dark:text-red-400'
                                    : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {item.title}
                              </span>
                              <span className="shrink-0 font-mono tabular-nums text-slate-400">
                                {formatRelativeTime(item.timestamp)}
                              </span>
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                              {item.detail}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveView('submit')}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 sm:px-4 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>New Complaint</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {loading ? (
            <div className="space-y-4">
              <div className="h-48 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/60" />
              <div className="h-24 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/60" />
            </div>
          ) : (
            <>
              {activeView === 'overview' && (
                <OverviewView
                  complaints={complaints}
                  role={role}
                  onSelectComplaint={(id) => setSelectedId(id)}
                  onNavigate={handleNavigate}
                  onReportCategory={(category) => {
                    setSubmitPreset({ category });
                    setActiveView('submit');
                  }}
                />
              )}

              {activeView === 'queue' && (
                <ComplaintsQueueView
                  complaints={complaints}
                  filters={filters}
                  onChangeFilters={(patch) =>
                    setFilters((prev) => ({ ...prev, ...patch }))
                  }
                  onResetFilters={() => setFilters(DEFAULT_FILTERS)}
                  onSelectComplaint={(id) => setSelectedId(id)}
                  onToggleUpvote={handleToggleUpvote}
                  onUpdateStatus={handleUpdateStatus}
                  onBulkUpdateStatus={handleBulkUpdateStatus}
                  onBulkDelete={handleBulkDelete}
                  onOpenSubmit={() => setActiveView('submit')}
                  role={role}
                  voterId={voterId}
                  currentStudentId={studentProfile.id}
                  searchInputRef={searchInputRef}
                />
              )}

              {activeView === 'submit' && (
                <SubmitComplaintView
                  existingComplaints={complaints}
                  studentProfile={studentProfile}
                  voterId={voterId}
                  initialLocation={submitPreset.location}
                  initialCategory={submitPreset.category}
                  onClearPreset={() => setSubmitPreset({})}
                  onCreateComplaint={handleCreateComplaint}
                  onSelectExisting={(id) => setSelectedId(id)}
                  onUpvoteExisting={handleToggleUpvote}
                  onGoToQueue={() => setActiveView('queue')}
                />
              )}

              {activeView === 'map' && (
                <CampusMapView
                  complaints={complaints}
                  onSelectComplaint={(id) => setSelectedId(id)}
                  onReportInZone={(location, category) => {
                    setSubmitPreset({ location, category });
                    setActiveView('submit');
                  }}
                  onFilterByZone={(keyword) => {
                    setFilters({ ...DEFAULT_FILTERS, search: keyword });
                    setActiveView('queue');
                  }}
                />
              )}

              {activeView === 'analytics' && (
                <AnalyticsView complaints={complaints} isDark={theme === 'dark'} />
              )}

              {activeView === 'departments' && (
                <DepartmentsView
                  complaints={complaints}
                  onFilterByDepartment={(departmentId) => {
                    setFilters({ ...DEFAULT_FILTERS, departmentId });
                    setActiveView('queue');
                  }}
                  onImportComplaints={(imported) => {
                    void importComplaintsApi(imported)
                      .then((res) => {
                        setComplaints(res.complaints);
                        showToast(`Restored ${res.complaints.length} records to server.`);
                      })
                      .catch(() => showToast('Failed to restore backup.'));
                  }}
                  onClearAllData={() => {
                    void clearAllComplaintsApi()
                      .then(() => {
                        setComplaints([]);
                        setReadNotifIds([]);
                        showToast('All complaints cleared from server.');
                      })
                      .catch(() => showToast('Failed to clear complaints.'));
                  }}
                />
              )}
            </>
          )}
        </main>

        <footer className="border-t border-slate-200 px-4 py-4 text-xs text-slate-500 sm:px-8 dark:border-slate-800 dark:text-slate-400">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <span>CampusDesk Grievance & Facilities Portal</span>
            <span>Real-time server-synced operations</span>
          </div>
        </footer>
      </div>

      <ComplaintDrawer
        complaint={selectedComplaint}
        role={role}
        voterId={voterId}
        currentStudentId={studentProfile.id}
        onClose={() => setSelectedId(null)}
        onToggleUpvote={handleToggleUpvote}
        onUpdateStatus={handleUpdateStatus}
        onUpdatePriority={handleUpdatePriority}
        onReassignDepartment={handleReassignDepartment}
        onUpdateAssignee={handleUpdateAssignee}
        onAddComment={handleAddComment}
        onSubmitFeedback={handleSubmitFeedback}
        onDeleteComplaint={handleDeleteComplaint}
      />

      {profileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setProfileModalOpen(false)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleSaveProfile}
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-modal-title"
            className="relative z-10 w-full max-w-md space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#0F1623]"
          >
            <div className="flex items-center justify-between">
              <h2
                id="profile-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Student Profile
              </h2>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                aria-label="Close profile dialog"
                className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Full name
                <input
                  type="text"
                  required
                  value={profileDraft.name}
                  onChange={(e) =>
                    setProfileDraft((p) => ({ ...p, name: e.target.value }))
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Student / Roll ID
                <input
                  type="text"
                  required
                  value={profileDraft.id}
                  onChange={(e) =>
                    setProfileDraft((p) => ({ ...p, id: e.target.value }))
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Campus email
                <input
                  type="email"
                  required
                  value={profileDraft.email}
                  onChange={(e) =>
                    setProfileDraft((p) => ({ ...p, email: e.target.value }))
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Save profile
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-lg border border-slate-200 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg dark:border-slate-700 dark:bg-white dark:text-slate-900"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
