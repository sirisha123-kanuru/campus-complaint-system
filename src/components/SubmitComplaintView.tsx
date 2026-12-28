import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  ImagePlus,
  Mic,
  MicOff,
  ShieldCheck,
  ThumbsUp,
  X,
} from 'lucide-react';
import {
  ALL_CATEGORIES,
  ALL_PRIORITIES,
  Attachment,
  CATEGORY_COMMON_ISSUES,
  Complaint,
  ComplaintCategory,
  ComplaintPriority,
  SLA_HOURS_BY_PRIORITY,
  StudentProfile,
} from '../types/complaint';
import { DEPARTMENTS } from '../data/seedComplaints';
import {
  findPossibleDuplicates,
  getDepartmentForCategory,
  getDepartmentName,
} from '../utils/storage';
import type { CreateComplaintPayload } from '../utils/api';

interface SubmitComplaintViewProps {
  existingComplaints: Complaint[];
  studentProfile: StudentProfile;
  voterId: string;
  initialLocation?: string;
  initialCategory?: ComplaintCategory;
  onClearPreset?: () => void;
  onCreateComplaint: (payload: CreateComplaintPayload) => Promise<Complaint>;
  onSelectExisting: (id: string) => void;
  onUpvoteExisting: (id: string) => void;
  onGoToQueue: () => void;
}

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
    };
    length: number;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const LOCATION_SUGGESTIONS = [
  'Central Library, 2nd Floor North Wing',
  'Hostel Block A, Floor 3',
  'Hostel Block B, Floor 2 Corridor',
  'Engineering Block C, Lab 302',
  'Main Auditorium Lobby',
  'South Gate Bus Bay',
  'Cafeteria Dining Hall',
  'Sports Complex Locker Area',
];

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result));
      img.onload = () => {
        const maxWidth = 960;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function SubmitComplaintView({
  existingComplaints,
  studentProfile,
  voterId,
  initialLocation,
  initialCategory,
  onClearPreset,
  onCreateComplaint,
  onSelectExisting,
  onUpvoteExisting,
  onGoToQueue,
}: SubmitComplaintViewProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ComplaintCategory>(
    initialCategory ?? 'Hostel'
  );
  const [location, setLocation] = useState(initialLocation ?? '');
  const [priority, setPriority] = useState<ComplaintPriority>('Medium');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<Complaint | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    if (initialLocation) setLocation(initialLocation);
    if (initialCategory) setCategory(initialCategory);
    if (initialLocation || initialCategory) onClearPreset?.();
  }, [initialLocation, initialCategory, onClearPreset]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const speechCtor = (
    window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    }
  ).SpeechRecognition ??
    (
      window as unknown as {
        webkitSpeechRecognition?: SpeechRecognitionCtor;
      }
    ).webkitSpeechRecognition;

  const toggleDictation = () => {
    if (!speechCtor) return;
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    try {
      const rec = new speechCtor();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (event) => {
        const last = event.results[event.results.length - 1];
        const transcript = last?.[0]?.transcript?.trim();
        if (transcript) {
          setDescription((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      rec.onend = () => setIsListening(false);
      rec.onerror = () => setIsListening(false);
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
    }
  };

  const routedDepartmentId = getDepartmentForCategory(category);
  const routedDepartment = DEPARTMENTS.find((d) => d.id === routedDepartmentId);
  const slaHours = SLA_HOURS_BY_PRIORITY[priority];

  const duplicates = useMemo(
    () => findPossibleDuplicates(title, location, existingComplaints),
    [title, location, existingComplaints]
  );

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const remaining = 3 - attachments.length;
    const toProcess = files.slice(0, remaining);

    try {
      const processed: Attachment[] = await Promise.all(
        toProcess.map(async (file, idx) => ({
          id: `att-${Date.now()}-${idx}`,
          name: file.name,
          url: await compressImageToDataUrl(file),
          caption: file.name,
        }))
      );
      setAttachments((prev) => [...prev, ...processed]);
    } catch {
      setError('Could not attach the selected image. Try a smaller JPG or PNG file.');
    }
    e.target.value = '';
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (title.trim().length < 6) {
      setError('Please enter a descriptive title (at least 6 characters).');
      return;
    }
    if (location.trim().length < 3) {
      setError('Please specify the campus building, floor, or room.');
      return;
    }
    if (description.trim().length < 20) {
      setError('Please add at least 20 characters describing the issue.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await onCreateComplaint({
        title: title.trim(),
        description: description.trim(),
        category,
        location: location.trim(),
        priority,
        isAnonymous,
        submittedBy: studentProfile.name,
        studentId: studentProfile.id,
        studentEmail: studentProfile.email,
        voterId,
        attachments,
      });
      setSubmittedTicket(created);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to submit complaint right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setLocation('');
    setCategory('Hostel');
    setPriority('Medium');
    setIsAnonymous(false);
    setAttachments([]);
    setError('');
    setSubmittedTicket(null);
    setCopiedId(false);
  };

  const copyTicketId = async () => {
    if (!submittedTicket) return;
    try {
      await navigator.clipboard.writeText(submittedTicket.id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  if (submittedTicket) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-[#0F1623]">
        <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Complaint registered
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Your report has been routed to{' '}
          <strong className="font-medium text-slate-900 dark:text-slate-100">
            {getDepartmentName(submittedTicket.departmentId)}
          </strong>{' '}
          and assigned to {submittedTicket.assignedTo}.
        </p>

        <dl className="mt-6 grid grid-cols-2 gap-4 border-y border-slate-200 py-5 text-xs dark:border-slate-800">
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Reference ID</dt>
            <dd className="mt-1 flex items-center gap-2 font-mono text-base font-semibold text-slate-900 dark:text-slate-100">
              <span>{submittedTicket.id}</span>
              <button
                type="button"
                onClick={copyTicketId}
                aria-label="Copy ticket ID"
                className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              {copiedId && (
                <span className="font-sans text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  Copied
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Target SLA Window</dt>
            <dd className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {SLA_HOURS_BY_PRIORITY[submittedTicket.priority]} hours
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Priority</dt>
            <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">
              {submittedTicket.priority}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Privacy</dt>
            <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">
              {submittedTicket.isAnonymous ? 'Anonymous' : submittedTicket.submittedBy}
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onSelectExisting(submittedTicket.id)}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            Track ticket
          </button>
          <button
            type="button"
            onClick={resetForm}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Submit another
          </button>
          <button
            type="button"
            onClick={onGoToQueue}
            className="px-2 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          >
            View all complaints
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Submit a Campus Report
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Provide clear location details and optional photo evidence for faster routing.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-[#0F1623]"
        >
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="complaint-title"
              className="mb-1.5 block text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              Issue summary
            </label>
            <input
              id="complaint-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Broken ceiling fan in Hostel Block A Room 214"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="complaint-category"
                className="mb-1.5 block text-sm font-medium text-slate-900 dark:text-slate-100"
              >
                Category
              </label>
              <select
                id="complaint-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
              >
                {ALL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="complaint-priority"
                className="mb-1.5 block text-sm font-medium text-slate-900 dark:text-slate-100"
              >
                Urgency level
              </label>
              <select
                id="complaint-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
              >
                {ALL_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p} ({SLA_HOURS_BY_PRIORITY[p]}h SLA)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">
              Quick-select common {category.toLowerCase()} issue
            </span>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COMMON_ISSUES[category].map((issue) => (
                <button
                  key={issue}
                  type="button"
                  onClick={() => {
                    setTitle(`${category}: ${issue}`);
                    if (!description.trim()) {
                      setDescription(
                        `Reporting an issue regarding ${issue.toLowerCase()} in the ${category.toLowerCase()} area. `
                      );
                    }
                  }}
                  className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:border-blue-500 dark:hover:bg-blue-950/50 dark:hover:text-blue-300"
                >
                  {issue}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="complaint-location"
              className="mb-1.5 block text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              Building & room location
            </label>
            <input
              id="complaint-location"
              type="text"
              required
              list="campus-locations"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Central Library, 2nd Floor North Wing"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
            />
            <datalist id="campus-locations">
              {LOCATION_SUGGESTIONS.map((loc) => (
                <option key={loc} value={loc} />
              ))}
            </datalist>
          </div>

          {duplicates.length > 0 && (
            <div className="space-y-3 rounded-lg bg-slate-50 p-4 dark:bg-slate-800/50">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Similar open complaints found — upvote instead of duplicating?
              </p>
              <div className="space-y-2">
                {duplicates.map((dup) => (
                  <div
                    key={dup.id}
                    className="flex items-center justify-between gap-3 border-t border-slate-200 pt-2.5 text-xs dark:border-slate-700"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectExisting(dup.id)}
                      className="min-w-0 text-left hover:underline"
                    >
                      <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                        {dup.id}
                      </span>{' '}
                      <span className="text-slate-900 dark:text-slate-100">{dup.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpvoteExisting(dup.id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono tabular-nums text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <ThumbsUp className="h-3 w-3" />
                      {dup.upvotes}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="complaint-description"
                className="block text-sm font-medium text-slate-900 dark:text-slate-100"
              >
                Detailed description
              </label>
              {speechCtor && (
                <button
                  type="button"
                  onClick={toggleDictation}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isListening
                      ? 'border-red-500 bg-red-50 text-red-700 dark:border-red-500 dark:bg-red-950/40 dark:text-red-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="h-3.5 w-3.5" />
                      Stop dictation
                    </>
                  ) : (
                    <>
                      <Mic className="h-3.5 w-3.5" />
                      Dictate
                    </>
                  )}
                </button>
              )}
            </div>
            <textarea
              id="complaint-description"
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what happened, when you noticed it, and how it affects students or staff..."
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {description.trim().length} characters (minimum 20)
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Photo evidence (optional)
              </span>
              <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {attachments.length}/3 images
              </span>
            </div>

            {attachments.length > 0 && (
              <div className="grid grid-cols-3 gap-3">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="relative overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700"
                  >
                    <img
                      src={att.url}
                      alt={att.name}
                      className="h-24 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                      }
                      aria-label={`Remove ${att.name}`}
                      className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-slate-900"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {attachments.length < 3 && (
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-5 text-sm text-slate-600 transition-colors hover:border-blue-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:border-blue-500 dark:hover:bg-slate-800/40">
                <ImagePlus className="h-4 w-4" />
                <span>Attach photo from device (JPG or PNG)</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          <label className="flex items-start gap-3 rounded-lg bg-slate-50 p-4 text-sm dark:bg-slate-800/50">
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span>
              <span className="flex items-center gap-1.5 font-medium text-slate-900 dark:text-slate-100">
                <ShieldCheck className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                Submit anonymously
              </span>
              <span className="mt-0.5 block text-xs text-slate-600 dark:text-slate-400">
                Your name and student ID will be masked from public listings and department staff views.
              </span>
            </span>
          </label>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Reset
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {submitting ? 'Submitting…' : 'Submit Complaint'}
            </button>
          </div>
        </form>
      </div>

      <aside className="space-y-5 lg:col-span-4 lg:pt-[76px]">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F1623]">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Routing Preview
          </h2>
          <dl className="mt-4 space-y-4 text-xs">
            <div className="border-b border-slate-100 pb-3 dark:border-slate-800">
              <dt className="text-slate-500 dark:text-slate-400">Assigned Department</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                {routedDepartment?.name}
              </dd>
            </div>
            <div className="border-b border-slate-100 pb-3 dark:border-slate-800">
              <dt className="text-slate-500 dark:text-slate-400">Department Officer</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                {routedDepartment?.lead}
              </dd>
            </div>
            <div className="border-b border-slate-100 pb-3 dark:border-slate-800">
              <dt className="text-slate-500 dark:text-slate-400">SLA Resolution Target</dt>
              <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-blue-700 dark:text-blue-400">
                Within {slaHours} hours
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Office Location</dt>
              <dd className="mt-1 text-slate-700 dark:text-slate-300">
                {routedDepartment?.building}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-[#0F1623] dark:text-slate-400">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Emergency Escalation
          </h3>
          <p className="mt-2">
            For immediate physical safety, fire, or medical emergencies, contact Campus Security directly at{' '}
            <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
              +91 40-2300-1100
            </span>{' '}
            (24/7 Main Gate Operations Desk).
          </p>
        </div>
      </aside>
    </div>
  );
}
