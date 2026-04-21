import { useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  CalendarDays,
  CircleX,
  Check,
  Clock3,
  Flame,
  MoonStar,
} from 'lucide-react'

type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat'

interface Task {
  id: string
  time: string
  title: string
  scheduledAt: string | null
}

interface DaySchedule {
  day: DayKey
  label: string
  category: 'standard' | 'english' | 'sunday'
  tasks: Task[]
}

type CheckedState = Record<string, boolean>
type TaskOutcome = 'checked' | 'missed'
type TaskStateMap = Record<string, TaskOutcome>
type VisualStatus = 'completed' | 'missed' | 'window' | 'upcoming'

const STORAGE_KEY = 'productivity-prayer-tracker-v1'
const WEEK_META_KEY = 'productivity-prayer-tracker-week-meta-v1'
const DAY_ORDER: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const TEN_MINUTES_IN_MS = 10 * 60 * 1000
const SEVEN_DAYS_IN_MS = 7 * 24 * 60 * 60 * 1000

const standardTemplate: Task[] = [
  { id: 'fajr-prayer', time: '04:10', title: 'Намози бомдод', scheduledAt: '04:10' },
  { id: 'school', time: '08:00', title: 'Мактаб', scheduledAt: '08:00' },
  { id: 'dhuhr-lunch', time: '12:25', title: 'Намози пешин ва нисфирӯзӣ', scheduledAt: '12:25' },
  { id: 'react-work', time: '13:30', title: 'Кор (рушди React/TypeScript)', scheduledAt: '13:30' },
  { id: 'asr-break', time: '16:50', title: 'Намози аср (танаффуси кор)', scheduledAt: '16:50' },
  { id: 'family-dinner', time: '19:00', title: 'Шом бо оила', scheduledAt: '19:00' },
  { id: 'maghrib-prayer', time: '19:15', title: 'Намози шом', scheduledAt: '19:15' },
  {
    id: 'homework-english-revision',
    time: '20:00',
    title: 'Вазифаи мактабӣ ва такрори англисӣ',
    scheduledAt: '20:00',
  },
  { id: 'isha-prayer', time: '20:45', title: 'Намози хуфтан', scheduledAt: '20:45' },
  {
    id: 'frontend-deep-dive',
    time: '21:30',
    title: 'Худомӯзӣ (омӯзиши амиқи Frontend)',
    scheduledAt: '21:30',
  },
  { id: 'limited-phone-usage', time: '22:15', title: 'Истифодаи маҳдуди телефон', scheduledAt: '22:15' },
  { id: 'sleep', time: '23:00', title: 'Хоб', scheduledAt: '23:00' },
]

const englishTemplate: Task[] = [
  { id: 'fajr-prayer', time: '04:10', title: 'Намози бомдод', scheduledAt: '04:10' },
  { id: 'school-early-session', time: '08:00 - 09:30', title: 'Мактаб (дарси барвақтӣ)', scheduledAt: '08:00' },
  {
    id: 'leave-for-english',
    time: '09:30',
    title: 'Аз мактаб ба курси англисӣ рафтан',
    scheduledAt: '09:30',
  },
  {
    id: 'english-course-active-study',
    time: '10:00 - 11:00',
    title: 'Курси хусусии англисӣ (омӯзиши фаъол)',
    scheduledAt: '10:00',
  },
  {
    id: 'return-school-break',
    time: '11:00 - 12:25',
    title: 'Бозгашт ба мактаб / танаффуси омӯзиш',
    scheduledAt: '11:00',
  },
  { id: 'dhuhr-lunch', time: '12:25', title: 'Намози пешин ва нисфирӯзӣ', scheduledAt: '12:25' },
  { id: 'react-work', time: '13:30', title: 'Кор (рушди React/TypeScript)', scheduledAt: '13:30' },
  { id: 'asr-prayer', time: '16:50', title: 'Намози аср', scheduledAt: '16:50' },
  { id: 'maghrib-prayer', time: '19:15', title: 'Намози шом', scheduledAt: '19:15' },
  {
    id: 'english-course-homework',
    time: '19:30',
    title: 'Курси хусусии англисӣ ва вазифа',
    scheduledAt: '19:30',
  },
  { id: 'isha-prayer', time: '20:45', title: 'Намози хуфтан', scheduledAt: '20:45' },
  { id: 'school-homework', time: '21:00', title: 'Вазифаи мактабӣ', scheduledAt: '21:00' },
  { id: 'phone-limit', time: '22:00', title: 'Истифодаи телефон (30 дақиқа)', scheduledAt: '22:00' },
  { id: 'sleep', time: '22:30', title: 'Хоб', scheduledAt: '22:30' },
]

const sundayTemplate: Task[] = [
  { id: 'rest', time: 'Ҳар вақт', title: 'Истироҳат', scheduledAt: null },
  { id: 'weekly-planning', time: '10:00', title: 'Банақшагирии ҳафтаина', scheduledAt: '10:00' },
  { id: 'deep-english-revision', time: '16:00', title: 'Такрори амиқи англисӣ', scheduledAt: '16:00' },
]

const weekSchedule: Record<DayKey, DaySchedule> = {
  sun: { day: 'sun', label: 'Якшанбе', category: 'sunday', tasks: sundayTemplate },
  mon: { day: 'mon', label: 'Душанбе', category: 'standard', tasks: standardTemplate },
  tue: { day: 'tue', label: 'Сешанбе', category: 'english', tasks: englishTemplate },
  wed: { day: 'wed', label: 'Чоршанбе', category: 'standard', tasks: standardTemplate },
  thu: { day: 'thu', label: 'Панҷшанбе', category: 'english', tasks: englishTemplate },
  fri: { day: 'fri', label: 'Ҷумъа', category: 'standard', tasks: standardTemplate },
  sat: { day: 'sat', label: 'Шанбе', category: 'english', tasks: englishTemplate },
}

function getDayKey(date: Date): DayKey {
  return DAY_ORDER[date.getDay()]
}

function getTaskStorageKey(day: DayKey, taskId: string): string {
  return `${day}__${taskId}`
}

function parseTimeParts(time: string): { hours: number; minutes: number; seconds: number } {
  const [h, m, s] = time.split(':').map((part) => Number(part))
  return { hours: h || 0, minutes: m || 0, seconds: s || 0 }
}

function formatDateKey(date: Date): string {
  const pad = (value: number) => value.toString().padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function getWeekStartMonday(date: Date): Date {
  const start = new Date(date)
  const day = start.getDay()
  const diffFromMonday = (day + 6) % 7
  start.setDate(start.getDate() - diffFromMonday)
  start.setHours(0, 0, 0, 0)
  return start
}

function getTaskWindowStart(task: Task, referenceNow: Date): Date | null {
  if (!task.scheduledAt) {
    return null
  }

  const { hours, minutes } = parseTimeParts(task.scheduledAt)
  const taskDate = new Date(referenceNow)
  taskDate.setHours(hours, minutes, 0, 0)
  return taskDate
}

function useLocalStorageState(key: string, initialValue: TaskStateMap) {
  const [state, setState] = useState<TaskStateMap>(() => {
    if (typeof window === 'undefined') {
      return initialValue
    }

    try {
      const saved = localStorage.getItem(key)
      if (!saved) {
        return initialValue
      }

      const parsed = JSON.parse(saved) as CheckedState | TaskStateMap
      const migrated = Object.entries(parsed).reduce<TaskStateMap>((acc, [entryKey, value]) => {
        if (value === true || value === 'checked') {
          acc[entryKey] = 'checked'
        } else if (value === 'missed') {
          acc[entryKey] = 'missed'
        }
        return acc
      }, {})

      return migrated
    } catch {
      return initialValue
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state))
    } catch {
      // Ignore localStorage write errors (private mode/quota/etc.).
    }
  }, [key, state])

  return [state, setState] as const
}

interface WeekMeta {
  currentWeekStart: string
  lastWeekResult: number | null
  lastArchiveDate: string | null
}

function useWeekMeta(now: Date) {
  const [weekMeta, setWeekMeta] = useState<WeekMeta>(() => {
    const defaultMeta: WeekMeta = {
      currentWeekStart: formatDateKey(getWeekStartMonday(now)),
      lastWeekResult: null,
      lastArchiveDate: null,
    }

    if (typeof window === 'undefined') {
      return defaultMeta
    }

    try {
      const raw = localStorage.getItem(WEEK_META_KEY)
      if (!raw) {
        return defaultMeta
      }

      const parsed = JSON.parse(raw) as Partial<WeekMeta>
      if (!parsed.currentWeekStart) {
        return defaultMeta
      }

      return {
        currentWeekStart: parsed.currentWeekStart,
        lastWeekResult: typeof parsed.lastWeekResult === 'number' ? parsed.lastWeekResult : null,
        lastArchiveDate: typeof parsed.lastArchiveDate === 'string' ? parsed.lastArchiveDate : null,
      }
    } catch {
      return defaultMeta
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(WEEK_META_KEY, JSON.stringify(weekMeta))
    } catch {
      // Ignore localStorage write errors.
    }
  }, [weekMeta])

  return [weekMeta, setWeekMeta] as const
}

function App() {
  const [liveNow, setLiveNow] = useState<Date>(() => new Date())
  const [taskStateMap, setTaskStateMap] = useLocalStorageState(STORAGE_KEY, {})
  const [weekMeta, setWeekMeta] = useWeekMeta(new Date())

  useEffect(() => {
    const clockTimer = window.setInterval(() => {
      setLiveNow(new Date())
    }, 1000)

    return () => window.clearInterval(clockTimer)
  }, [])

  const now = liveNow
  const activeDay = getDayKey(liveNow)
  const activeSchedule = weekSchedule[activeDay]

  useEffect(() => {
    const currentWeekStartDate = getWeekStartMonday(now)
    const currentWeekStartKey = formatDateKey(currentWeekStartDate)
    const savedWeekStartDate = new Date(`${weekMeta.currentWeekStart}T00:00:00`)

    if (Number.isNaN(savedWeekStartDate.getTime())) {
      setWeekMeta((previous) => ({
        ...previous,
        currentWeekStart: currentWeekStartKey,
      }))
      return
    }

    const elapsedMs = currentWeekStartDate.getTime() - savedWeekStartDate.getTime()
    const weekChanged = elapsedMs >= SEVEN_DAYS_IN_MS || currentWeekStartKey !== weekMeta.currentWeekStart
    if (!weekChanged) {
      return
    }

    const allSchedules = DAY_ORDER.map((day) => weekSchedule[day])
    const totalTasks = allSchedules.reduce((acc, schedule) => acc + schedule.tasks.length, 0)
    const completedTasks = allSchedules.reduce((acc, schedule) => {
      const dayChecked = schedule.tasks.reduce((taskCount, task) => {
        const key = getTaskStorageKey(schedule.day, task.id)
        return taskCount + (taskStateMap[key] === 'checked' ? 1 : 0)
      }, 0)
      return acc + dayChecked
    }, 0)
    const archivedResult = totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0

    setWeekMeta({
      currentWeekStart: currentWeekStartKey,
      lastWeekResult: archivedResult,
      lastArchiveDate: now.toISOString(),
    })
    setTaskStateMap({})
  }, [now, setTaskStateMap, setWeekMeta, taskStateMap, weekMeta.currentWeekStart])

  useEffect(() => {
    const evaluateMissedTasks = () => {
      const checkMoment = new Date()

      setTaskStateMap((previous) => {
        const nextState = { ...previous }
        let changed = false

        activeSchedule.tasks.forEach((task) => {
          const storageKey = getTaskStorageKey(activeDay, task.id)
          if (nextState[storageKey] === 'checked' || nextState[storageKey] === 'missed') {
            return
          }

          const start = getTaskWindowStart(task, checkMoment)
          if (!start) {
            return
          }

          const deadline = start.getTime() + TEN_MINUTES_IN_MS
          if (checkMoment.getTime() > deadline) {
            nextState[storageKey] = 'missed'
            changed = true
          }
        })

        return changed ? nextState : previous
      })
    }

    evaluateMissedTasks()
    const interval = window.setInterval(evaluateMissedTasks, 60_000)
    return () => window.clearInterval(interval)
  }, [activeDay, activeSchedule.tasks, setTaskStateMap])

  const todayProgress = useMemo(() => {
    const total = activeSchedule.tasks.length
    const completed = activeSchedule.tasks.reduce((acc, task) => {
      const storageKey = getTaskStorageKey(activeDay, task.id)
      return acc + (taskStateMap[storageKey] === 'checked' ? 1 : 0)
    }, 0)
    const missed = activeSchedule.tasks.reduce((acc, task) => {
      const storageKey = getTaskStorageKey(activeDay, task.id)
      return acc + (taskStateMap[storageKey] === 'missed' ? 1 : 0)
    }, 0)
    const percent = total ? Math.round((completed / total) * 100) : 0

    return { completed, missed, total, percent }
  }, [activeDay, activeSchedule.tasks, taskStateMap])

  const weeklyProgress = useMemo(() => {
    const allSchedules = DAY_ORDER.map((day) => weekSchedule[day])
    const totalTasks = allSchedules.reduce((acc, schedule) => acc + schedule.tasks.length, 0)
    const totalChecked = allSchedules.reduce((acc, schedule) => {
      const done = schedule.tasks.reduce((taskCount, task) => {
        const storageKey = getTaskStorageKey(schedule.day, task.id)
        return taskCount + (taskStateMap[storageKey] === 'checked' ? 1 : 0)
      }, 0)
      return acc + done
    }, 0)

    const percentage = totalTasks ? Math.round((totalChecked / totalTasks) * 100) : 0
    return { percentage, totalTasks, totalChecked }
  }, [taskStateMap])

  const isSundayPerformanceWindow = activeDay === 'sun'
  const dayTypeText =
    activeSchedule.category === 'sunday'
      ? 'Рӯзи истироҳат ва банақшагирӣ'
      : activeSchedule.category === 'english'
        ? 'Рӯзи курси англисӣ'
        : 'Рӯзи стандартӣ'

  const coachAdvice = useMemo(() => {
    if (weeklyProgress.percentage <= 50) {
      return {
        toneClass: 'border-red-300/50 bg-red-500/20 text-red-100',
        message:
          'Аҳмад, ин чи хел кор аст? Танбалӣ накун! Бо ин рафторат ту ҳеҷ гоҳ ба мақсадҳоят (ZAZA, Dushanbe Design) намерасӣ. Аз ҷоят хез ва корро сар кун, вагарна ояндаатро бохтӣ!',
      }
    }

    if (weeklyProgress.percentage <= 79) {
      return {
        toneClass: 'border-orange-300/50 bg-orange-500/20 text-orange-100',
        message:
          'Бад нест, лекин ин кам аст. Ту метавонӣ беҳтар кор кунӣ. Кӯшиши бештар кун ва фоизро аз 80 боло бардор. Интизом калиди муваффақият аст!',
      }
    }

    return {
      toneClass: 'border-emerald-300/45 bg-gradient-to-r from-emerald-500/25 to-amber-400/25 text-emerald-100',
      message:
        'Беҳтарин! Ту мисли як инженери ҳақиқӣ кор карда истодаӣ. Ҳамин хел идома деҳ, ту дар роҳи дуруст ҳастӣ. Мошин ва мақсадҳоят аллакай наздиканд!',
    }
  }, [weeklyProgress.percentage])

  const progressRingStyle = useMemo(
    () => ({
      background: `conic-gradient(#d4af37 ${todayProgress.percent * 3.6}deg, rgba(255,255,255,0.14) 0deg)`,
    }),
    [todayProgress.percent],
  )

  const clockDisplay = useMemo(
    () =>
      now.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    [now],
  )
  const dateDisplay = useMemo(
    () =>
      now.toLocaleDateString('tg-TJ', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
    [now],
  )

  const getTaskVisualStatus = (task: Task): VisualStatus => {
    const storageKey = getTaskStorageKey(activeDay, task.id)
    const outcome = taskStateMap[storageKey]
    if (outcome === 'checked') {
      return 'completed'
    }
    if (outcome === 'missed') {
      return 'missed'
    }

    const start = getTaskWindowStart(task, now)
    if (!start) {
      return 'window'
    }

    const startTime = start.getTime()
    const deadline = startTime + TEN_MINUTES_IN_MS
    const nowMs = now.getTime()
    if (nowMs >= startTime && nowMs <= deadline) {
      return 'window'
    }
    if (nowMs > deadline) {
      return 'missed'
    }
    return 'upcoming'
  }

  const toggleTask = (task: Task) => {
    const visualStatus = getTaskVisualStatus(task)
    if (visualStatus === 'completed' || visualStatus === 'missed' || visualStatus === 'upcoming') {
      return
    }

    const storageKey = getTaskStorageKey(activeDay, task.id)
    setTaskStateMap((previous) => ({
      ...previous,
      [storageKey]: 'checked',
    }))
  }

  return (
    <main className="min-h-screen bg-[#050505] bg-[radial-gradient(circle_at_20%_0%,rgba(212,175,55,0.15),transparent_55%),radial-gradient(circle_at_85%_20%,rgba(130,90,15,0.16),transparent_45%)] p-4 text-slate-100 sm:p-6 lg:p-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6 rounded-3xl border border-white/12 bg-white/5 p-5 shadow-2xl shadow-black/50 backdrop-blur-xl sm:p-7">
          <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-amber-300/35 bg-amber-300/10 px-3 py-1 text-xs font-medium uppercase tracking-[0.2em] text-amber-200">
                <MoonStar className="h-3.5 w-3.5" />
                Назоратгари намоз ва самаранокӣ
              </p>
              <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-4xl">
                Панели ҷадвали муҳандис
              </h1>
              <p className="mt-2 text-sm text-slate-300 sm:text-base">
                Рӯзи ҷорӣ: <span className="font-semibold text-amber-200">{activeSchedule.label}</span>
              </p>
              <p className="mt-2 inline-flex items-center gap-2 rounded-lg border border-sky-300/30 bg-sky-400/10 px-3 py-1.5 text-sm font-medium text-sky-100">
                <Clock3 className="h-4 w-4" />
                {dateDisplay} • {clockDisplay}
              </p>
            </div>
          </div>
        </header>

        <section className="mb-6 grid gap-4 md:grid-cols-3">
          <article className="rounded-3xl border border-white/12 bg-white/5 p-5 shadow-xl shadow-black/30 backdrop-blur-xl">
            <p className="mb-2 inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-slate-400">
              <BarChart3 className="h-4 w-4 text-amber-300" />
              Натиҷаи миёнаи ҳафтаина
            </p>
            <h2 className="text-4xl font-semibold text-amber-200">{weeklyProgress.percentage}%</h2>
            <p className="mt-2 text-sm text-slate-300">
              {weeklyProgress.totalChecked}/{weeklyProgress.totalTasks} вазифа дар ин ҳафта иҷро шуд.
            </p>
            {weekMeta.lastWeekResult !== null ? (
              <p className="mt-1 text-xs text-slate-400">Ҳафтаи гузашта: {weekMeta.lastWeekResult}%</p>
            ) : null}
          </article>

          <article className="rounded-3xl border border-white/12 bg-white/5 p-5 shadow-xl shadow-black/30 backdrop-blur-xl">
            <p className="mb-2 inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-slate-400">
              <Flame className="h-4 w-4 text-orange-300" />
              Пешравии имрӯза
            </p>
            <div className="flex items-center gap-4">
              <div className="grid h-16 w-16 place-items-center rounded-full p-[4px]" style={progressRingStyle}>
                <div className="grid h-full w-full place-items-center rounded-full bg-[#0a0a0a] text-sm font-semibold text-amber-100">
                  {todayProgress.percent}%
                </div>
              </div>
              <div className="text-sm text-slate-300">
                <p>
                  {todayProgress.completed}/{todayProgress.total} барои {activeSchedule.label} иҷро шудааст.
                </p>
                <p className="text-rose-300">{todayProgress.missed} аз даст рафт (ҳамчун 0% ҳисоб мешавад).</p>
              </div>
            </div>
          </article>

          <article className="rounded-3xl border border-white/12 bg-white/5 p-5 shadow-xl shadow-black/30 backdrop-blur-xl">
            <p className="mb-2 inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-slate-400">
              <CalendarDays className="h-4 w-4 text-violet-300" />
              Навъи рӯз
            </p>
            <h2 className="text-2xl font-semibold text-white">{activeSchedule.label}</h2>
            <p className="mt-2 text-sm text-slate-300">{dayTypeText}</p>
          </article>
        </section>

        <section className={`mb-6 rounded-3xl border p-4 text-sm shadow-xl shadow-black/30 backdrop-blur-xl sm:p-5 ${coachAdvice.toneClass}`}>
          <h3 className="text-base font-semibold sm:text-lg">Маслиҳати Мураббӣ</h3>
          <p className="mt-2 leading-relaxed">{coachAdvice.message}</p>
        </section>

        <section className="rounded-3xl border border-white/12 bg-white/5 p-4 shadow-xl shadow-black/30 backdrop-blur-xl sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-semibold text-white sm:text-xl">Ҷадвали {activeSchedule.label}</h3>
            <span className="text-xs uppercase tracking-[0.15em] text-slate-400">Филтри худкори рӯз (Зинда)</span>
          </div>

          <ul className="space-y-2.5">
            {activeSchedule.tasks.map((task) => {
              const visualStatus = getTaskVisualStatus(task)
              const checked = visualStatus === 'completed'
              const missed = visualStatus === 'missed'
              const inWindow = visualStatus === 'window'
              const disabled = missed || visualStatus === 'upcoming' || checked
              const rowColorClass = checked
                ? 'border-emerald-400/30 bg-emerald-500/10'
                : missed
                  ? 'border-rose-400/35 bg-rose-500/10'
                  : 'border-sky-400/25 bg-sky-500/5'

              return (
                <li
                  key={`${activeDay}-${task.id}`}
                  className={`group rounded-2xl border px-3 py-3 transition sm:px-4 ${rowColorClass} ${
                    inWindow ? 'animate-pulse shadow-[0_0_20px_rgba(56,189,248,0.25)]' : ''
                  }`}
                >
                  <label className={`flex items-center gap-3 ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggleTask(task)}
                      className="peer sr-only"
                    />
                    <span
                      className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border transition ${
                        checked
                          ? 'border-emerald-300 bg-emerald-400/20'
                          : missed
                            ? 'border-rose-300 bg-rose-400/15'
                            : 'border-sky-300/50 bg-black/20'
                      }`}
                    >
                      {checked ? (
                        <Check className="h-4 w-4 text-emerald-200" />
                      ) : missed ? (
                        <CircleX className="h-4 w-4 text-rose-200" />
                      ) : null}
                    </span>

                    <div className="flex w-full flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
                      <span
                        className={`text-sm font-medium transition sm:text-base ${
                          checked
                            ? 'text-emerald-200 line-through'
                            : missed
                              ? 'text-rose-200 line-through'
                              : 'text-sky-100'
                        }`}
                      >
                        {task.title}
                      </span>
                      <div className="text-xs sm:text-sm">
                        <p className={checked ? 'text-emerald-300' : missed ? 'text-rose-300' : 'text-sky-300'}>
                          {task.time}
                        </p>
                        <p className="text-[11px] uppercase tracking-wide text-slate-400">
                          {checked ? 'Иҷро шуд' : missed ? 'Аз даст рафт' : inWindow ? 'Ҳозир (10 дақ равзана)' : 'Дар пеш'}
                        </p>
                      </div>
                    </div>
                  </label>
                </li>
              )
            })}
          </ul>
        </section>

        {isSundayPerformanceWindow ? (
          <section className="mt-4 rounded-3xl border border-amber-300/30 bg-amber-400/10 p-4 text-sm text-amber-100 shadow-xl shadow-black/30 backdrop-blur-xl sm:p-5">
            Натиҷаи ҳафтаина: <span className="font-semibold">{weeklyProgress.percentage}%</span>. Хулосаи рӯзи якшанбе
            бойгонӣ шуда, душанбе соати 00:00 худкор аз нав оғоз мешавад.
          </section>
        ) : null}
      </div>
    </main>
  )
}

export default App
