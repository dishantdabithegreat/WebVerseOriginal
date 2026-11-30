import React, { useEffect, useState } from 'react';
import { Award, Calendar, CheckCircle2, Copy, Dumbbell, FlaskConical, Home, Plane, QrCode, Trophy, Utensils, Wrench } from 'lucide-react';
import type { CategoryDefinition, WebsiteManifest } from '../../../shared/types.ts';
import { ApiError, apiRequest } from '../../lib/api.ts';

interface BookingResource {
  id: string;
  name: string;
  category: string;
  description: string;
  durationMinutes: number;
  capacityPerSlot: number;
  priceCents: number;
  slots: string[];
  remainingBySlot: Record<string, number>;
}

interface Reservation {
  id: string;
  resourceName: string;
  guestName: string;
  guestEmail: string;
  date: string;
  slot: string;
  partySize: number;
  ticketCode: string;
  checkedIn: boolean;
  status: 'confirmed' | 'checked_in' | 'completed' | 'cancelled';
}

interface Course {
  id: string;
  title: string;
  instructor: string;
  level: string;
  description: string;
  passingScorePercent: number;
  lessons: Array<{ id: string; title: string; durationMin: number; summary: string; content: string }>;
  quiz: Array<{ id: string; prompt: string; options: string[] }>;
}

interface Enrollment {
  id: string;
  courseId: string;
  learnerName: string;
  completedLessonIds: string[];
  bestScorePercent?: number;
  passed: boolean;
  certificateCode?: string;
}

const RESTAURANT_MENU = [
  { name: 'Wood-Fired Maitake & Black Garlic Tart', course: 'Starter', price: 19, tags: ['Vegetarian'] },
  { name: 'Dry-Aged King Salmon with Charred Leek', course: 'Main', price: 38, tags: ['Gluten-Free'] },
  { name: 'Hearth-Baked Sourdough & Cultured Butter', course: 'Side', price: 11, tags: ['Vegetarian'] },
  { name: 'Smoked Quinoa & Charred Broccolini Bowl', course: 'Main', price: 29, tags: ['Vegetarian', 'Gluten-Free'] },
];

const LEAGUE_STANDINGS = [
  { rank: 1, club: 'Northside Rovers', played: 12, won: 9, drawn: 2, lost: 1, pts: 29 },
  { rank: 2, club: 'Harbor Athletic', played: 12, won: 8, drawn: 2, lost: 2, pts: 26 },
  { rank: 3, club: 'Cascade United', played: 12, won: 7, drawn: 3, lost: 2, pts: 24 },
  { rank: 4, club: 'Beacon Hill FC', played: 12, won: 5, drawn: 2, lost: 5, pts: 17 },
];

export function BookingAndEducationSite({
  instance,
  category,
  activeSection,
}: {
  instance: WebsiteManifest;
  category: CategoryDefinition;
  activeSection: string;
}) {
  const isEducation = instance.engineMode === 'education';
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Booking state
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [resources, setResources] = useState<BookingResource[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [selectedResourceId, setSelectedResourceId] = useState('');
  const [selectedSlot, setSelectedSlot] = useState('11:00');
  const [partySize, setPartySize] = useState(2);
  const [guestName, setGuestName] = useState('Morgan Blake');
  const [guestEmail, setGuestEmail] = useState('morgan@example.org');
  const [notes, setNotes] = useState('');
  const [ticketCodeInput, setTicketCodeInput] = useState('');

  // Domain extensions for Booking
  const [homePrice, setHomePrice] = useState(1480000);
  const [downPct, setDownPct] = useState(20);
  const [mortRate, setMortRate] = useState(6.1);
  const [mortYears, setMortYears] = useState(30);
  const [menuDiet, setMenuDiet] = useState('All');
  const [tripNights, setTripNights] = useState(3);
  const [homeTrade, setHomeTrade] = useState<'Plumbing' | 'HVAC' | 'Electrical'>('HVAC');
  const [homeHours, setHomeHours] = useState(2);
  const [petName, setPetName] = useState('Milo (Golden Retriever · 28kg)');

  // Education state
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [activeLessonId, setActiveLessonId] = useState<string>('');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  // Science Kinetics sliders (cat-32)
  const [tempC, setTempC] = useState(37);
  const [phVal, setPhVal] = useState(7.2);

  // Fitness TDEE & Macro calculator (cat-34)
  const [weightKg, setWeightKg] = useState(74);
  const [heightCm, setHeightCm] = useState(176);
  const [ageYrs, setAgeYrs] = useState(29);
  const [activityMult, setActivityMult] = useState(1.55);
  const [fitGoal, setFitGoal] = useState<'cut' | 'maintain' | 'bulk'>('maintain');

  const loadData = async () => {
    try {
      if (isEducation) {
        const res = await apiRequest<{ courses: Course[]; enrollments: Enrollment[] }>(
          `/instances/${instance.slug}/education/courses`
        );
        setCourses(res.courses);
        setEnrollments(res.enrollments);
        if (res.courses[0]?.lessons[0] && !activeLessonId) {
          setActiveLessonId(res.courses[0].lessons[0].id);
        }
      } else {
        const res = await apiRequest<{ date: string; resources: BookingResource[]; reservations: Reservation[] }>(
          `/instances/${instance.slug}/booking/resources?date=${date}`
        );
        setResources(res.resources);
        setReservations(res.reservations);
        if (res.resources[0] && !selectedResourceId) {
          setSelectedResourceId(res.resources[0].id);
        }
      }
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Failed to load data.' });
    }
  };

  useEffect(() => {
    loadData();
  }, [instance.slug, date]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const created = await apiRequest<Reservation>(`/instances/${instance.slug}/booking/reservations`, {
        method: 'POST',
        body: JSON.stringify({
          resourceId: selectedResourceId,
          date,
          slot: selectedSlot,
          partySize,
          guestName,
          guestEmail,
          notes: category.slug === 'pet-animal-services' ? `${petName} · ${notes}` : notes,
        }),
      });
      setNotice({ type: 'ok', text: `Confirmed! Ticket/Pass Code: ${created.ticketCode}` });
      setNotes('');
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Booking failed.' });
    }
  };

  const handleBookingStatus = async (resId: string, status: Reservation['status']) => {
    try {
      await apiRequest(`/instances/${instance.slug}/booking/reservations/${resId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Status update failed.' });
    }
  };

  const handleTicketCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const res = await apiRequest<Reservation>(`/instances/${instance.slug}/booking/tickets/checkin`, {
        method: 'POST',
        body: JSON.stringify({ ticketCode: ticketCodeInput }),
      });
      setNotice({ type: 'ok', text: `Checked in ${res.guestName} (${res.ticketCode}). Single-use pass redeemed.` });
      setTicketCodeInput('');
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Check-in failed.' });
    }
  };

  const handleEnroll = async (courseId: string) => {
    try {
      await apiRequest(`/instances/${instance.slug}/education/enroll`, {
        method: 'POST',
        body: JSON.stringify({ courseId, learnerName: guestName }),
      });
      setNotice({ type: 'ok', text: 'Enrolled in program! Complete lessons and submit the graded assessment.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Enrollment failed.' });
    }
  };

  const handleCompleteLesson = async (courseId: string, lessonId: string) => {
    try {
      await apiRequest(`/instances/${instance.slug}/education/lessons/complete`, {
        method: 'POST',
        body: JSON.stringify({ courseId, lessonId }),
      });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Could not record completion.' });
    }
  };

  const handleSubmitQuiz = async (courseId: string) => {
    try {
      const result = await apiRequest<{ scorePercent: number; passed: boolean; certificateCode?: string }>(
        `/instances/${instance.slug}/education/quiz/submit`,
        {
          method: 'POST',
          body: JSON.stringify({ courseId, answers: quizAnswers }),
        }
      );
      setNotice({
        type: result.passed ? 'ok' : 'err',
        text: result.passed
          ? `Passed with ${result.scorePercent}%! Verifiable Certificate Issued: ${result.certificateCode}`
          : `Scored ${result.scorePercent}%. Review the lessons and try again.`,
      });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Quiz submission failed.' });
    }
  };

  // ============================================================================
  // EDUCATION, RESEARCH SCIENCE & FITNESS NUTRITION
  // ============================================================================
  if (isEducation) {
    const course = courses[0];
    const enrollment = course ? enrollments.find((e) => e.courseId === course.id) : undefined;
    const activeLesson = course?.lessons.find((l) => l.id === activeLessonId) || course?.lessons[0];

    // Research curve points (Michaelis-Menten scaled by Temp & pH optimum)
    const tempFactor = Math.exp(-Math.pow((tempC - 37) / 14, 2));
    const phFactor = Math.exp(-Math.pow((phVal - 7.2) / 1.8, 2));
    const vmax = 100 * tempFactor * phFactor;
    const curvePts = Array.from({ length: 11 }, (_, i) => {
      const s = i * 10;
      const v = (vmax * s) / (22 + s);
      const x = 20 + i * 26;
      const y = 115 - v * 0.95;
      return `${x},${y.toFixed(1)}`;
    }).join(' ');

    // Fitness TDEE math
    const bmr = 10 * weightKg + 6.25 * heightCm - 5 * ageYrs + 5;
    const tdee = Math.round(bmr * activityMult);
    const targetKcal = fitGoal === 'cut' ? tdee - 400 : fitGoal === 'bulk' ? tdee + 300 : tdee;
    const proteinG = Math.round(weightKg * 2.0);
    const fatG = Math.round((targetKcal * 0.25) / 9);
    const carbsG = Math.max(50, Math.round((targetKcal - proteinG * 4 - fatG * 9) / 4));

    return (
      <div className="space-y-8">
        {notice && (
          <div
            role="status"
            className={`p-3.5 rounded-lg border text-xs font-medium ${
              notice.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Domain Interactive Lab / Macro Planner */}
        {category.slug === 'research-science' && (
          <section className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
                  <FlaskConical className="w-4 h-4 text-blue-700" />
                  <span>Interactive Enzyme Kinetics Curve Simulator</span>
                </div>
                <span className="font-mono text-xs text-slate-600 tabular-nums">Peak Vmax: {vmax.toFixed(1)} µmol/min</span>
              </div>
              <svg viewBox="0 0 300 130" className="w-full h-36 bg-slate-50 border border-slate-200 rounded-lg">
                <line x1="20" y1="115" x2="285" y2="115" stroke="#94a3b8" strokeWidth="1" />
                <line x1="20" y1="15" x2="20" y2="115" stroke="#94a3b8" strokeWidth="1" />
                <polyline fill="none" stroke={instance.branding.primaryColor} strokeWidth="2.5" points={curvePts} />
                <text x="150" y="127" fontSize="8" fill="#64748b" textAnchor="middle">Substrate Concentration [S] (mM)</text>
              </svg>
            </div>
            <div className="lg:col-span-5 space-y-4 text-xs">
              <div>
                <div className="flex justify-between font-medium text-slate-700 mb-1">
                  <span>Reaction Temperature</span>
                  <span className="font-mono tabular-nums">{tempC} °C</span>
                </div>
                <input type="range" min={10} max={65} value={tempC} onChange={(e) => setTempC(Number(e.target.value))} className="w-full" />
              </div>
              <div>
                <div className="flex justify-between font-medium text-slate-700 mb-1">
                  <span>Buffer pH</span>
                  <span className="font-mono tabular-nums">{phVal.toFixed(1)}</span>
                </div>
                <input type="range" min={4} max={10} step="0.2" value={phVal} onChange={(e) => setPhVal(Number(e.target.value))} className="w-full" />
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(`@article{lindqvist2026kinetics, title={Reproducible Open-Science Methods}, journal={LabNotebook Commons}, year={2026}}`);
                  setNotice({ type: 'ok', text: 'Copied BibTeX citation to clipboard.' });
                }}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy BibTeX Citation</span>
              </button>
            </div>
          </section>
        )}

        {category.slug === 'fitness-nutrition' && (
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
                <Dumbbell className="w-4 h-4 text-emerald-700" />
                <span>Daily TDEE & Macro Target Calculator</span>
              </div>
              <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums">
                <span className="font-bold text-slate-900">{targetKcal} kcal/day</span>
                <span className="text-blue-700">Protein: {proteinG}g</span>
                <span className="text-amber-700">Carbs: {carbsG}g</span>
                <span className="text-emerald-700">Fats: {fatG}g</span>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              <div>
                <label className="block text-slate-600 mb-1">Weight (kg)</label>
                <input type="number" value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value))} className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Height (cm)</label>
                <input type="number" value={heightCm} onChange={(e) => setHeightCm(Number(e.target.value))} className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Age</label>
                <input type="number" value={ageYrs} onChange={(e) => setAgeYrs(Number(e.target.value))} className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Activity</label>
                <select value={activityMult} onChange={(e) => setActivityMult(Number(e.target.value))} className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white">
                  <option value={1.2}>Sedentary</option>
                  <option value={1.55}>Moderate (3–4x/wk)</option>
                  <option value={1.725}>Athlete (6x/wk)</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Goal</label>
                <select value={fitGoal} onChange={(e) => setFitGoal(e.target.value as typeof fitGoal)} className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white">
                  <option value="cut">Fat Loss (-400)</option>
                  <option value="maintain">Maintenance</option>
                  <option value="bulk">Lean Gain (+300)</option>
                </select>
              </div>
            </div>
          </section>
        )}

        {course && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div>
                <div className="text-xs text-slate-500">{course.level} · {course.instructor}</div>
                <h2 className="font-display text-lg font-bold text-slate-900 mt-1">{course.title}</h2>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{course.description}</p>
              </div>

              {!enrollment ? (
                <button
                  type="button"
                  onClick={() => handleEnroll(course.id)}
                  style={{ backgroundColor: instance.branding.primaryColor }}
                  className="w-full py-2.5 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Enroll Now (Free Demo Seat)
                </button>
              ) : (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-2">
                  <div className="flex justify-between font-semibold text-slate-900">
                    <span>Progress</span>
                    <span className="font-mono">{enrollment.completedLessonIds.length} / {course.lessons.length}</span>
                  </div>
                  <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600"
                      style={{ width: `${(enrollment.completedLessonIds.length / course.lessons.length) * 100}%` }}
                    />
                  </div>
                  {enrollment.bestScorePercent !== undefined && (
                    <div className="font-mono text-slate-700">Best Quiz Score: {enrollment.bestScorePercent}%</div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700">Curriculum Modules</div>
                {course.lessons.map((lesson) => {
                  const done = enrollment?.completedLessonIds.includes(lesson.id);
                  const active = activeLesson?.id === lesson.id;
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => setActiveLessonId(lesson.id)}
                      className={`w-full text-left p-3 rounded-lg border text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        active ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span className="font-medium truncate">{lesson.title}</span>
                      {done && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </aside>

            <div className="lg:col-span-8 space-y-6">
              {activeLesson && (
                <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="font-display text-xl font-bold text-slate-900">{activeLesson.title}</h3>
                    <span className="font-mono text-xs text-slate-500">{activeLesson.durationMin} min</span>
                  </div>
                  <p className="text-sm font-medium text-slate-700">{activeLesson.summary}</p>
                  <p className="text-sm text-slate-600 leading-relaxed">{activeLesson.content}</p>
                  {enrollment && (
                    <button
                      type="button"
                      onClick={() => handleCompleteLesson(course.id, activeLesson.id)}
                      className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      {enrollment.completedLessonIds.includes(activeLesson.id) ? 'Module Completed' : 'Mark Module Complete'}
                    </button>
                  )}
                </section>
              )}

              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-slate-900">Graded Assessment (Passing: {course.passingScorePercent}%)</h3>
                  <span className="text-xs text-slate-500">Answer keys verified server-side</span>
                </div>
                <div className="space-y-4">
                  {course.quiz.map((q, idx) => (
                    <div key={q.id} className="space-y-2 border-b border-slate-100 pb-4 last:border-0">
                      <div className="text-sm font-semibold text-slate-900">{idx + 1}. {q.prompt}</div>
                      <div className="space-y-1.5">
                        {q.options.map((opt, oIdx) => (
                          <label key={opt} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                            <input
                              type="radio"
                              name={q.id}
                              checked={quizAnswers[q.id] === oIdx}
                              onChange={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={!enrollment}
                  onClick={() => handleSubmitQuiz(course.id)}
                  style={{ backgroundColor: enrollment ? instance.branding.primaryColor : undefined }}
                  className="px-5 py-2.5 bg-slate-200 disabled:text-slate-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  {enrollment ? 'Submit Quiz for Grading' : 'Enroll First to Unlock Quiz'}
                </button>
              </section>

              {enrollment?.certificateCode && (
                <section className="bg-emerald-50 border border-emerald-200 rounded-xl p-6 flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 font-display text-base font-bold text-emerald-950">
                      <Award className="w-5 h-5 text-emerald-700" />
                      <span>Verified Completion Certificate</span>
                    </div>
                    <p className="text-xs text-emerald-900">
                      Awarded to {enrollment.learnerName} for {course.title} ({enrollment.bestScorePercent}%).
                    </p>
                  </div>
                  <div className="font-mono text-sm font-bold text-emerald-900 bg-white px-3 py-2 rounded-lg border border-emerald-200">
                    {enrollment.certificateCode}
                  </div>
                </section>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // BOOKING: REAL ESTATE, TRAVEL, RESTAURANT, SPORTS, EVENTS, HOME, PETS
  // ============================================================================
  const activeResource = resources.find((r) => r.id === selectedResourceId) || resources[0];
  const loanPrincipal = homePrice * (1 - downPct / 100);
  const mortMonthlyRate = mortRate / 100 / 12;
  const mortN = mortYears * 12;
  const estMortgage =
    mortMonthlyRate === 0
      ? loanPrincipal / mortN
      : (loanPrincipal * mortMonthlyRate * Math.pow(1 + mortMonthlyRate, mortN)) / (Math.pow(1 + mortMonthlyRate, mortN) - 1);

  const homeEstimate = (homeTrade === 'Electrical' ? 135 : homeTrade === 'Plumbing' ? 120 : 110) * homeHours;

  return (
    <div className="space-y-8">
      {notice && (
        <div
          role="status"
          className={`p-3.5 rounded-lg border text-xs font-medium ${
            notice.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Domain-Specific Interactive Tools Above Booking Grid */}
      {category.slug === 'real-estate-property' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <Home className="w-4 h-4 text-blue-700" />
              <span>Interactive Mortgage & Monthly Payment Calculator</span>
            </div>
            <div className="font-mono text-lg font-bold text-blue-700 tabular-nums">
              Est. ${Math.round(estMortgage).toLocaleString()}/mo P&amp;I
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-slate-600 mb-1">Property Price ($)</label>
              <input type="number" step="10000" value={homePrice} onChange={(e) => setHomePrice(Number(e.target.value))} className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono" />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Down Payment (%)</label>
              <input type="number" min="3" max="80" value={downPct} onChange={(e) => setDownPct(Number(e.target.value))} className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono" />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Interest Rate (%)</label>
              <input type="number" step="0.1" value={mortRate} onChange={(e) => setMortRate(Number(e.target.value))} className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono" />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Loan Term</label>
              <select value={mortYears} onChange={(e) => setMortYears(Number(e.target.value))} className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white font-mono">
                <option value={15}>15 Years Fixed</option>
                <option value={30}>30 Years Fixed</option>
              </select>
            </div>
          </div>
        </section>
      )}

      {category.slug === 'food-hospitality' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <Utensils className="w-4 h-4 text-amber-700" />
              <span>Tonight&apos;s Seasonal Hearth Menu</span>
            </div>
            <div className="flex gap-1.5 text-xs">
              {['All', 'Vegetarian', 'Gluten-Free'].map((diet) => (
                <button
                  key={diet}
                  type="button"
                  onClick={() => setMenuDiet(diet)}
                  className={`px-2.5 py-1 rounded-lg border cursor-pointer ${menuDiet === diet ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200'}`}
                >
                  {diet}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {RESTAURANT_MENU.filter((m) => menuDiet === 'All' || m.tags.includes(menuDiet)).map((dish) => (
              <div key={dish.name} className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-900">{dish.name}</div>
                  <div className="text-slate-500">{dish.course} · {dish.tags.join(' / ')}</div>
                </div>
                <span className="font-mono font-bold text-slate-900">${dish.price}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {category.slug === 'sports-recreation' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <Trophy className="w-4 h-4 text-amber-600" />
            <span>Club League Standings</span>
          </div>
          <div className="overflow-x-auto text-xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Club</th>
                  <th className="py-2 pr-3 text-right">P</th>
                  <th className="py-2 pr-3 text-right">W</th>
                  <th className="py-2 pr-3 text-right">D</th>
                  <th className="py-2 pr-3 text-right">L</th>
                  <th className="py-2 text-right">PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {LEAGUE_STANDINGS.map((row) => (
                  <tr key={row.club}>
                    <td className="py-2 pr-3 font-bold">{row.rank}</td>
                    <td className="py-2 pr-3 font-sans font-semibold text-slate-900">{row.club}</td>
                    <td className="py-2 pr-3 text-right">{row.played}</td>
                    <td className="py-2 pr-3 text-right">{row.won}</td>
                    <td className="py-2 pr-3 text-right">{row.drawn}</td>
                    <td className="py-2 pr-3 text-right">{row.lost}</td>
                    <td className="py-2 text-right font-bold text-slate-900">{row.pts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {category.slug === 'travel-tourism' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <Plane className="w-4 h-4 text-blue-700" />
            <span>Trip Duration Estimator:</span>
            <input type="number" min={1} max={14} value={tripNights} onChange={(e) => setTripNights(Number(e.target.value))} className="w-16 px-2 py-1 border border-slate-300 rounded font-mono" />
            <span>nights × {partySize} travelers</span>
          </div>
          {activeResource && (
            <div className="font-mono font-bold text-slate-900">
              Estimated Stay Total: ${((activeResource.priceCents * tripNights) / 100).toLocaleString()}
            </div>
          )}
        </section>
      )}

      {category.slug === 'home-local-services' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <Wrench className="w-4 h-4 text-slate-700" />
            <span className="font-semibold text-slate-900">Instant Job Estimator:</span>
            <select value={homeTrade} onChange={(e) => setHomeTrade(e.target.value as typeof homeTrade)} className="px-2.5 py-1 border border-slate-300 rounded bg-white">
              <option value="HVAC">HVAC Tech ($110/hr)</option>
              <option value="Plumbing">Licensed Plumber ($120/hr)</option>
              <option value="Electrical">Master Electrician ($135/hr)</option>
            </select>
            <input type="number" min={1} max={8} value={homeHours} onChange={(e) => setHomeHours(Number(e.target.value))} className="w-16 px-2 py-1 border border-slate-300 rounded font-mono" />
            <span>hours</span>
          </div>
          <div className="font-mono font-bold text-slate-900">Estimated Labor Quote: ${homeEstimate}</div>
        </section>
      )}

      {category.slug === 'pet-animal-services' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-900">Active Pet Profile:</span>
            <select value={petName} onChange={(e) => setPetName(e.target.value)} className="px-3 py-1.5 border border-slate-300 rounded-lg bg-white">
              <option value="Milo (Golden Retriever · 28kg)">Milo (Golden Retriever · 28kg · Vaccines Current)</option>
              <option value="Luna (British Shorthair · 4.5kg)">Luna (British Shorthair · 4.5kg · Indoor)</option>
              <option value="Biscuit (Corgi · 12kg)">Biscuit (Corgi · 12kg · Fear-Free Note)</option>
            </select>
          </div>
          <span className="font-mono text-emerald-700 font-semibold">Rabies &amp; DHPP Verified</span>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-slate-900">Live Availability</h2>
            <div className="flex items-center gap-2 text-xs">
              <Calendar className="w-4 h-4 text-slate-500" />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-xs"
              />
            </div>
          </div>

          <div className="space-y-4">
            {resources.map((res) => (
              <article
                key={res.id}
                className={`bg-white border rounded-xl p-5 space-y-4 ${
                  selectedResourceId === res.id ? 'border-slate-900' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500">{res.category} · {res.durationMinutes} min · Max {res.capacityPerSlot}/slot</div>
                    <h3 className="font-display text-base font-bold text-slate-900 mt-0.5">{res.name}</h3>
                    <p className="text-xs text-slate-600 mt-1">{res.description}</p>
                  </div>
                  <div className="font-mono text-sm font-bold text-slate-900 tabular-nums shrink-0">
                    {res.priceCents > 0 ? `$${(res.priceCents / 100).toFixed(2)}` : 'Complimentary'}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {res.slots.map((s) => {
                    const remaining = res.remainingBySlot[s] ?? res.capacityPerSlot;
                    const chosen = selectedResourceId === res.id && selectedSlot === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        disabled={remaining <= 0}
                        onClick={() => {
                          setSelectedResourceId(res.id);
                          setSelectedSlot(s);
                        }}
                        className={`px-3 py-1.5 text-xs font-mono rounded-lg border cursor-pointer disabled:opacity-40 ${
                          chosen
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        {s} ({remaining} left)
                      </button>
                    );
                  })}
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* Reservation Form & Gate Check-in */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h3 className="font-display text-base font-bold text-slate-900">Confirm Reservation</h3>
          {activeResource && (
            <form onSubmit={handleBook} className="space-y-3">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                <div className="font-semibold text-slate-900">{activeResource.name}</div>
                <div className="font-mono text-slate-600 mt-0.5">{date} at {selectedSlot}</div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Guests / Seats</label>
                  <input
                    type="number"
                    min={1}
                    max={activeResource.capacityPerSlot}
                    value={partySize}
                    onChange={(e) => setPartySize(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Guest Name</label>
                  <input type="text" required value={guestName} onChange={(e) => setGuestName(e.target.value)} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                <input type="email" required value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Special Requests / Notes</label>
                <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes..." className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
              </div>
              <button
                type="submit"
                style={{ backgroundColor: instance.branding.primaryColor }}
                className="w-full py-2.5 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Confirm Booking &amp; Issue Pass
              </button>
            </form>
          )}

          {(category.slug === 'events-ticketing' || activeSection === 'manage') && (
            <form onSubmit={handleTicketCheckin} className="pt-4 border-t border-slate-200 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <QrCode className="w-3.5 h-3.5" />
                <span>Gate Check-In Redemption (Single-Use)</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={ticketCodeInput}
                  onChange={(e) => setTicketCodeInput(e.target.value)}
                  placeholder="Enter pass code (e.g. TKT-...)"
                  className="flex-1 px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
                <button type="submit" className="px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer">
                  Redeem
                </button>
              </div>
            </form>
          )}
        </aside>
      </div>

      {/* Reservations & Visual Pass Cards */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h3 className="font-display text-base font-bold text-slate-900">Confirmed Passes &amp; Bookings ({reservations.length})</h3>
        <div className="space-y-2.5">
          {reservations.map((b) => (
            <div key={b.id} className="border border-slate-200 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-semibold text-slate-900">
                    {b.resourceName} · <span className="font-mono">{b.ticketCode}</span>
                  </div>
                  <div className="text-slate-600 mt-0.5">
                    {b.guestName} ({b.partySize} guest{b.partySize > 1 ? 's' : ''}) · {b.date} at {b.slot} ·{' '}
                    <span className="font-semibold text-slate-900">{b.status}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {b.status === 'confirmed' && (
                  <>
                    <button type="button" onClick={() => handleBookingStatus(b.id, 'checked_in')} className="px-2.5 py-1 bg-slate-900 text-white rounded cursor-pointer">
                      Check In
                    </button>
                    <button type="button" onClick={() => handleBookingStatus(b.id, 'cancelled')} className="px-2.5 py-1 bg-red-50 text-red-700 border border-red-200 rounded cursor-pointer">
                      Cancel
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
