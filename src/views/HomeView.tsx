import { useState, type FormEvent } from 'react';
import type { HabitLog } from '../types/footprint';
import { categoryLabel } from '../utils/categoryLabel';

interface HomeViewProps {
  logs: HabitLog[];
}

const WEEKLY_GOAL_STORAGE_KEY = 'carbon-tracker-weekly-goal-kg';
const GOAL_SUGGESTIONS = [
  { label: 'Lower-emissions example', value: 50 },
  { label: 'Moderate example', value: 100 },
  { label: 'Flexible example', value: 200 },
] as const;

interface WeeklyGoalState {
  weeklyGoal: number | null;
  goalInput: string;
  storageMessage: string | null;
}

function getInitialWeeklyGoalState(): WeeklyGoalState {
  try {
    const savedGoal = window.localStorage.getItem(WEEKLY_GOAL_STORAGE_KEY);
    if (savedGoal === null) return { weeklyGoal: null, goalInput: '', storageMessage: null };

    const parsedGoal = Number(savedGoal);
    if (!Number.isFinite(parsedGoal) || parsedGoal <= 0) {
      return {
        weeklyGoal: null,
        goalInput: '',
        storageMessage: 'Your saved weekly goal is invalid. Enter a new goal to replace it.',
      };
    }

    return { weeklyGoal: parsedGoal, goalInput: String(parsedGoal), storageMessage: null };
  } catch {
    return {
      weeklyGoal: null,
      goalInput: '',
      storageMessage: 'Your browser could not load a saved goal. You can still set one for this visit.',
    };
  }
}

function categoryClass(category: string): string {
  return category.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
}

export function HomeView({ logs }: HomeViewProps) {
  const [today] = useState(() => new Date().toISOString().split('T')[0]);
  const todaysLogs = logs.filter((log) => log.date === today);
  const todaysImpact = todaysLogs.reduce((total, log) => total + log.co2Kg, 0);
  const weekStartDate = new Date(`${today}T00:00:00.000Z`);
  weekStartDate.setUTCDate(weekStartDate.getUTCDate() - ((weekStartDate.getUTCDay() + 6) % 7));
  const weekStart = weekStartDate.toISOString().slice(0, 10);
  const weekEndDate = new Date(weekStartDate);
  weekEndDate.setUTCDate(weekEndDate.getUTCDate() + 7);
  const weekEnd = weekEndDate.toISOString().slice(0, 10);
  const weeklyImpact = logs
    .filter((log) => log.date >= weekStart && log.date < weekEnd)
    .reduce((total, log) => total + log.co2Kg, 0);
  const [goalState, setGoalState] = useState(getInitialWeeklyGoalState);
  const { weeklyGoal, goalInput, storageMessage } = goalState;

  const saveWeeklyGoal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsedGoal = Number(goalInput);
    if (!Number.isFinite(parsedGoal) || parsedGoal <= 0) {
      setGoalState((current) => ({
        ...current,
        storageMessage: 'Enter a weekly goal greater than 0 kg CO₂e.',
      }));
      return;
    }

    let message: string | null = null;
    try {
      window.localStorage.setItem(WEEKLY_GOAL_STORAGE_KEY, String(parsedGoal));
    } catch {
      message = 'Your goal is set for this visit, but your browser could not save it for later.';
    }
    setGoalState({ weeklyGoal: parsedGoal, goalInput, storageMessage: message });
  };

  const removeWeeklyGoal = () => {
    let message: string | null = null;
    try {
      window.localStorage.removeItem(WEEKLY_GOAL_STORAGE_KEY);
    } catch {
      message = 'Your goal was removed for this visit, but your browser could not update the saved value.';
    }
    setGoalState({ weeklyGoal: null, goalInput: '', storageMessage: message });
  };

  const isOverGoal = weeklyGoal !== null && weeklyImpact > weeklyGoal;

  return (
    <main className="page-content">
      <section className="page-heading">
        <p className="eyebrow">Your personal climate journal</p>
        <h1>A lighter footprint, one day at a time.</h1>
        <p className="page-intro">Small choices add up. Keep an eye on your habits and see where your impact comes from.</p>
      </section>

      <section className="metric-grid" aria-label="Your impact summary">
        <article className="metric-card metric-card--mint">
          <p className="metric-label">Today&apos;s impact</p>
          <p className="metric-value">{todaysImpact.toFixed(1)} <span>kg CO₂e</span></p>
          <p className="metric-note">Across {todaysLogs.length} {todaysLogs.length === 1 ? 'logged habit' : 'logged habits'}</p>
        </article>
        <article className="metric-card metric-card--sky">
          <p className="metric-label">Weekly goal</p>
          <p className={`metric-value metric-value--status${isOverGoal ? ' metric-value--over-goal' : ''}`}>
            {weeklyGoal === null ? 'No goal set' : isOverGoal ? 'Over goal' : 'Within goal'}
          </p>
          <p className="metric-note">
            {weeklyGoal === null
              ? `${weeklyImpact.toFixed(1)} kg CO₂e logged this week`
              : `${weeklyImpact.toFixed(1)} of ${weeklyGoal.toFixed(1)} kg CO₂e this week`}
          </p>
        </article>
      </section>

      <section className="weekly-goal-section" aria-labelledby="weekly-goal-heading">
        <div className="weekly-goal-panel">
          <div className="weekly-goal-copy">
            <p className="eyebrow">Make it personal</p>
            <h2 id="weekly-goal-heading">Optional: Set Your Weekly Emissions Goal</h2>
            <p className="weekly-goal-intro">
              Choose a weekly limit that feels useful to you. Your goal is saved in this browser and
              compared with the habits you log from Monday through Sunday.
            </p>
          </div>

          <div className="weekly-goal-guide" id="weekly-goal-guide">
            <p className="weekly-goal-guide-title">A rough guide to weekly CO₂e</p>
            <p className="weekly-goal-guide-intro">
              Example goal levels for logged activities—not official standards:
            </p>
            <ul className="weekly-goal-suggestions">
              {GOAL_SUGGESTIONS.map(({ label, value }) => (
                <li key={value}>
                  <span>{label}</span>
                  <strong>{value} kg</strong>
                  <button
                    type="button"
                    aria-label={`Use ${value} kg CO₂e as your weekly goal`}
                    onClick={() => setGoalState((current) => ({ ...current, goalInput: String(value) }))}
                  >
                    Use goal
                  </button>
                </li>
              ))}
            </ul>
            <p className="weekly-goal-us-average">
              <strong>U.S. average: about 317 kg per person per week.</strong> This estimate uses
              2022 net national emissions divided by population; it includes the whole economy, so
              it is not directly comparable to the activities tracked here.{' '}
              <a
                href="https://www.epa.gov/ghgemissions/inventory-us-greenhouse-gas-emissions-and-sinks"
                target="_blank"
                rel="noreferrer"
              >
                EPA source
              </a>
            </p>
          </div>

          <form className="weekly-goal-form" onSubmit={saveWeeklyGoal}>
            <div className="form-field">
              <label htmlFor="weekly-goal-input">
                Weekly goal (kg CO₂e) <span className="optional-label">Optional</span>
              </label>
              <div className="weekly-goal-input-wrap">
                <input
                  id="weekly-goal-input"
                  type="number"
                  min="0.1"
                  step="0.1"
                  inputMode="decimal"
                  required
                  value={goalInput}
                  onChange={(event) =>
                    setGoalState((current) => ({ ...current, goalInput: event.target.value }))
                  }
                  aria-describedby="weekly-goal-guide"
                  placeholder="For example, 100"
                />
              </div>
            </div>
            <div className="weekly-goal-actions">
              <button className="primary-button" type="submit">
                {weeklyGoal === null ? 'Set weekly goal' : 'Save changes'}
              </button>
              {weeklyGoal !== null && (
                <button className="secondary-button" type="button" onClick={removeWeeklyGoal}>
                  Remove goal
                </button>
              )}
            </div>
            {storageMessage && (
              <p className="weekly-goal-storage-message" role="alert">
                {storageMessage}
              </p>
            )}
          </form>
        </div>
      </section>

      <section className="activity-section" aria-labelledby="today-activity-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">A look at today</p>
            <h2 id="today-activity-heading">Recent activity</h2>
          </div>
          <span className="entry-count">{todaysLogs.length} {todaysLogs.length === 1 ? 'entry' : 'entries'}</span>
        </div>
        {todaysLogs.length > 0 ? (
          <ul className="activity-list">
            {todaysLogs.map((log) => (
              <li key={log.id} className="activity-row">
                <div className="activity-copy">
                  <p className="activity-title">{log.description}</p>
                  <span className={`category-tag category-tag--${categoryClass(log.category)}`}>
                    {categoryLabel(log.category)}
                  </span>
                </div>
                <span className="activity-value">{log.co2Kg} kg CO₂e</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-state">No habits logged today yet. Your daily activity will show up here.</p>
        )}
      </section>
    </main>
  );
}