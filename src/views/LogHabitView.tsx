import { useEffect, useMemo, useState } from 'react';
import { getSupabaseClient } from '../lib/supabase';
import type { EmissionFactor, HabitLog, NewHabitLog } from '../types/footprint';
import { categoryLabel } from '../utils/categoryLabel';

interface LogHabitViewProps {
  logs: HabitLog[];
  factors: EmissionFactor[];
  onAddLog: (log: NewHabitLog) => Promise<void>;
}

interface MealIngredient {
  name: string;
  estimatedGrams: number;
  estimatedKgCo2e: number;
}

interface MealEstimate {
  ingredients: MealIngredient[];
  totalKgCo2e: number;
  confidence: 'low' | 'medium' | 'high';
}

function isResponseContext(value: unknown): value is Pick<Response, 'status' | 'clone'> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    typeof value.status === 'number' &&
    'clone' in value &&
    typeof value.clone === 'function'
  );
}

function isMealIngredient(value: unknown): value is MealIngredient {
  if (!value || typeof value !== 'object') return false;
  if (!('name' in value) || !('estimatedGrams' in value) || !('estimatedKgCo2e' in value)) {
    return false;
  }
  return (
    typeof value.name === 'string' &&
    value.name.trim().length > 0 &&
    value.name.length <= 80 &&
    typeof value.estimatedGrams === 'number' &&
    Number.isFinite(value.estimatedGrams) &&
    value.estimatedGrams > 0 &&
    value.estimatedGrams <= 5000 &&
    typeof value.estimatedKgCo2e === 'number' &&
    Number.isFinite(value.estimatedKgCo2e) &&
    value.estimatedKgCo2e >= 0 &&
    value.estimatedKgCo2e <= 30
  );
}

function isMealEstimate(value: unknown): value is MealEstimate {
  if (!value || typeof value !== 'object') return false;
  if (!('ingredients' in value) || !('totalKgCo2e' in value) || !('confidence' in value)) {
    return false;
  }
  const confidence = value.confidence;
  return (
    Array.isArray(value.ingredients) &&
    value.ingredients.length > 0 &&
    value.ingredients.length <= 12 &&
    value.ingredients.every(isMealIngredient) &&
    typeof value.totalKgCo2e === 'number' &&
    Number.isFinite(value.totalKgCo2e) &&
    value.totalKgCo2e > 0 &&
    value.totalKgCo2e <= 100 &&
    (confidence === 'low' || confidence === 'medium' || confidence === 'high')
  );
}

async function getFunctionErrorMessage(error: Error): Promise<string> {
  const context = 'context' in error ? error.context : null;
  if (!isResponseContext(context)) return error.message;

  let message: string | undefined;
  try {
    const body: unknown = await context.clone().json();
    if (body && typeof body === 'object') {
      if ('error' in body && typeof body.error === 'string') message = body.error;
      else if ('message' in body && typeof body.message === 'string') message = body.message;
    }
  } catch {
    // Keep the HTTP status as a useful fallback for non-JSON responses.
  }

  return message || `${error.message} (HTTP ${context.status})`;
}

function categoryClass(category: string): string {
  return category.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
}

function imageToDataUrl(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return Promise.reject(new Error('Choose a JPG, PNG, or WebP photo.'));
  }
  if (file.size > 10 * 1024 * 1024) {
    return Promise.reject(new Error('Choose a photo smaller than 10 MB.'));
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDimension = 1024;
      const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext('2d');
      if (!context) {
        reject(new Error('Could not prepare this photo. Try another image.'));
        return;
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
      if (dataUrl.length > 2_000_000) {
        reject(new Error('This photo is still too large to analyze. Choose a smaller image.'));
        return;
      }
      resolve(dataUrl);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read this photo. Try a JPG, PNG, or WebP image.'));
    };
    image.src = objectUrl;
  });
}

export function LogHabitView({ logs, factors, onAddLog }: LogHabitViewProps) {
  const [category, setCategory] = useState('');
  const [factorId, setFactorId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mealPhoto, setMealPhoto] = useState<File | null>(null);
  const [mealNote, setMealNote] = useState('');
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [mealEstimate, setMealEstimate] = useState<MealEstimate | null>(null);

  const categories = useMemo(() => {
    const existing = [...new Set(factors.map((f) => categoryLabel(f.category)))];
    return existing.includes('Food') ? existing : [...existing, 'Food'];
  }, [factors]);
  const mealPreviewUrl = useMemo(
    () => mealPhoto ? URL.createObjectURL(mealPhoto) : null,
    [mealPhoto],
  );
  const activeCategory = categories.includes(category) ? category : (categories[0] ?? '');
  const isFood = activeCategory === 'Food';
  const categoryFactors = factors.filter((f) =>
    isFood ? f.category === 'Diet' : f.category === activeCategory,
  );
  const factor = categoryFactors.find((f) => f.id === factorId) ?? categoryFactors[0];

  const qty = parseFloat(quantity);
  const hasValidQty = Number.isFinite(qty) && qty > 0;
  const co2Kg =
    factor && hasValidQty ? Math.round(qty * factor.kgCo2ePerUnit * 100) / 100 : 0;

  useEffect(() => {
    if (mealPreviewUrl) return () => URL.revokeObjectURL(mealPreviewUrl);
  }, [mealPreviewUrl]);

  const handleAnalyzeMeal = async () => {
    if (analyzing) return;
    if (!privacyConsent) {
      setError('Please review and accept the photo privacy notice before analyzing.');
      return;
    }
    if (!mealPhoto) {
      setError('Choose a photo of your meal first.');
      return;
    }

    setAnalyzing(true);
    setError(null);
    setMealEstimate(null);
    try {
      const imageDataUrl = await imageToDataUrl(mealPhoto);
      const supabase = getSupabaseClient();
      const { data, error: invokeError } = await supabase.functions.invoke('estimate-meal-carbon', {
        body: { imageDataUrl, mealNote: mealNote.trim() },
      });
      if (invokeError) {
        throw new Error(await getFunctionErrorMessage(invokeError));
      }
      if (!isMealEstimate(data)) {
        throw new Error('The meal analysis returned an unexpected result. Please try again.');
      }
      setMealEstimate(data);
      setMealPhoto(null);
      setPrivacyConsent(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not analyze this meal.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (isFood) {
      if (!mealEstimate) {
        setError('Analyze and review your meal before saving it.');
        return;
      }
      if (mealEstimate.totalKgCo2e < 0.01) {
        setError('The estimate is too small to save. Try analyzing the meal again.');
        return;
      }

      setSubmitting(true);
      setError(null);
      try {
        const ingredientSummary = mealEstimate.ingredients
          .map(({ name, estimatedGrams }) => `${name} (${Math.round(estimatedGrams)} g)`)
          .join(', ');
        const mealDescription = [
          `Meal: ${ingredientSummary}`,
          mealNote.trim(),
        ].filter(Boolean).join(' — ').slice(0, 500);
        await onAddLog({
          category: 'Diet',
          description: mealDescription,
          co2Kg: Math.round(mealEstimate.totalKgCo2e * 100) / 100,
          factorId: null,
          quantity: null,
        });
        setMealNote('');
        setMealEstimate(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not save entry.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!factor) return;

    if (!hasValidQty) {
      setError('Enter an amount greater than 0.');
      return;
    }
    if (co2Kg < 0.01) {
      setError('That amount is too small to record. Try a larger amount.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onAddLog({
        category: factor.category,
        description: description.trim() || factor.activity,
        co2Kg,
        factorId: factor.id,
        quantity: qty,
      });
      setQuantity('');
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save entry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="page-content page-content--wide">
      <section className="page-heading log-page-heading">
        <p className="eyebrow">A little more awareness, every day</p>
        <h1>Log a daily habit</h1>
        <p className="page-intro">
          Capture the things you do and get a simple estimate of their climate impact.
        </p>
      </section>

      <div className="log-layout">
        <form onSubmit={handleSubmit} className="habit-form habit-form--log">
          <div className="form-step-heading">
            <span className="form-step-number">01</span>
            <div>
              <p className="form-step-title">Tell us about it</p>
              <p className="form-step-note">Choose an activity and add a little detail.</p>
            </div>
          </div>

          <fieldset className="form-field category-field">
            <legend>Category</legend>
            <div className="category-options">
              {categories.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`category-option category-option--${categoryClass(item)}${activeCategory === item ? ' category-option--selected' : ''}`}
                  aria-pressed={activeCategory === item}
                  onClick={() => {
                    setCategory(item);
                    setFactorId('');
                    setError(null);
                  }}
                >
                  <span className="category-option-dot" aria-hidden="true" />
                  {item}
                </button>
              ))}
            </div>
          </fieldset>

          {isFood ? (
            <section className="food-estimator" aria-labelledby="food-estimator-heading">
              <div>
                <h2 id="food-estimator-heading" className="food-estimator-title">Estimate a meal</h2>
                <p className="food-estimator-intro">
                  Add a meal photo for an AI-powered, approximate ingredient and carbon estimate.
                </p>
              </div>

              <div className="form-field">
                <label htmlFor="meal-photo">Meal photo</label>
                <input
                  id="meal-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    setMealPhoto(event.target.files?.[0] ?? null);
                    setMealEstimate(null);
                    setError(null);
                  }}
                  disabled={analyzing}
                />
                <span className="field-hint">
                  JPG, PNG, or WebP; up to 10 MB. The photo is resized and stripped of metadata in your browser.
                </span>
              </div>

              {mealPhoto && (
                <div className="meal-photo-preview">
                  {mealPreviewUrl && <img src={mealPreviewUrl} alt="Selected meal preview" />}
                  <span>{mealPhoto.name}</span>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      setMealPhoto(null);
                      setError(null);
                    }}
                    disabled={analyzing}
                  >
                    Remove photo
                  </button>
                </div>
              )}

              <div className="form-field">
                <label htmlFor="meal-note">
                  Help identify the meal <span className="optional-label">Optional</span>
                </label>
                <textarea
                  id="meal-note"
                  value={mealNote}
                  onChange={(event) => {
                    setMealNote(event.target.value);
                    setMealEstimate(null);
                    setError(null);
                  }}
                  placeholder="For example: tofu instead of chicken, about one cup of rice"
                  maxLength={300}
                  rows={3}
                />
              </div>

              <label className="privacy-consent">
                <input
                  type="checkbox"
                  checked={privacyConsent}
                  onChange={(event) => {
                    setPrivacyConsent(event.target.checked);
                    setError(null);
                  }}
                  disabled={analyzing}
                />
                <span>
                  I agree to send this resized photo and optional note to OpenAI through Supabase for analysis.
                  The app won’t store the photo; OpenAI’s API data-handling and retention terms apply.
                  Up to 10 analyses are available per account each day.
                </span>
              </label>

              {mealEstimate && (
                <div className="meal-estimate" role="status" aria-live="polite">
                  <p className="meal-estimate-title">Estimated ingredients</p>
                  <ul>
                    {mealEstimate.ingredients.map((ingredient, index) => (
                      <li key={`${ingredient.name}-${index}`}>
                        <span>{ingredient.name} · {Math.round(ingredient.estimatedGrams)} g</span>
                        <span>{ingredient.estimatedKgCo2e.toFixed(2)} kg CO₂e</span>
                      </li>
                    ))}
                  </ul>
                  <p className="meal-estimate-confidence">
                    AI confidence: {mealEstimate.confidence}. Please check the ingredients and portions;
                    this is an estimate, not a measured footprint.
                  </p>
                </div>
              )}

              <button
                type="button"
                className="secondary-button"
                onClick={handleAnalyzeMeal}
                disabled={analyzing || !mealPhoto || !privacyConsent}
              >
                {analyzing ? 'Analyzing photo…' : mealEstimate ? 'Analyze another photo' : 'Estimate meal impact'}
              </button>
            </section>
          ) : (
            <>
              {factor ? (
                <>
                  <div className="form-field">
                    <label htmlFor="activity">Activity</label>
                    <select
                      id="activity"
                      value={factor.id}
                      onChange={(e) => setFactorId(e.target.value)}
                      required
                    >
                      {categoryFactors.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.activity}
                        </option>
                      ))}
                    </select>
                    <span className="field-hint">Measured per {factor.unit}</span>
                  </div>

                  <div className="form-field form-field--quantity">
                    <label htmlFor="quantity">Amount</label>
                    <div className="quantity-input-wrap">
                      <input
                        id="quantity"
                        type="number"
                        step="any"
                        min="0"
                        value={quantity}
                        onChange={(e) => {
                          setQuantity(e.target.value);
                          setError(null);
                        }}
                        placeholder="0"
                        required
                      />
                      <span className="quantity-unit">{factor.unit}</span>
                    </div>
                  </div>

                  <div className="form-field">
                    <label htmlFor="description">Note <span className="optional-label">Optional</span></label>
                    <input
                      id="description"
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Add a detail to remember this by"
                      maxLength={120}
                    />
                  </div>
                </>
              ) : (
                <p className="empty-state">
                  No emission factors are available for this category yet. Add factors in Supabase to log it.
                </p>
              )}
            </>
          )}

          {error && (
            <p role="alert" className="form-error">
              <span aria-hidden="true">!</span>
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || (isFood ? !mealEstimate : !factor)}
            className="primary-button log-submit"
          >
            <span>
              {submitting ? 'Saving entry…' : isFood ? 'Save meal estimate' : 'Add to my log'}
            </span>
            {!submitting && <span aria-hidden="true">→</span>}
          </button>
        </form>

        <aside className="impact-preview" aria-live="polite">
          <div className="impact-preview-orb impact-preview-orb--one" aria-hidden="true" />
          <div className="impact-preview-orb impact-preview-orb--two" aria-hidden="true" />
          <p className="impact-preview-kicker">Your estimate</p>
          <p className="impact-preview-value">
            {(isFood ? mealEstimate?.totalKgCo2e ?? 0 : co2Kg).toFixed(2)}<span>kg CO₂e</span>
          </p>
          <p className="impact-preview-description">
            {isFood
              ? mealEstimate
                ? 'AI estimate from the meal photo. Review the ingredients before saving.'
                : 'Upload a meal photo and accept the privacy notice to get an estimate.'
              : hasValidQty && factor
                ? `Estimated for ${qty} ${factor.unit} of ${factor.activity.toLowerCase()}.`
                : 'Add an amount to see the estimated impact.'}
          </p>
          <div className="impact-preview-divider" />
          <div className="impact-preview-factor">
            <span className={`category-dot category-dot--${categoryClass(activeCategory)}`} aria-hidden="true" />
            <div>
              <span className="impact-preview-factor-label">Selected category</span>
              <span className="impact-preview-factor-name">{activeCategory}</span>
            </div>
          </div>
          <p className="impact-preview-footnote">
            {isFood
              ? 'Meal estimates are AI-generated approximations and may miss ingredients or portion sizes.'
              : 'Estimates are a guide to help you notice patterns over time.'}
          </p>
        </aside>
      </div>

      <section className="logged-section" aria-labelledby="logged-entries-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Your activity, at a glance</p>
            <h2 id="logged-entries-heading">Recent Entries</h2>
          </div>
          <span className="entry-count">{logs.length} {logs.length === 1 ? 'entry' : 'entries'}</span>
        </div>
        {logs.length > 0 ? (
          <ul className="activity-list">
            {logs.map((log) => (
              <li key={log.id} className="activity-row">
                <div className="activity-copy">
                  <span className={`category-dot category-dot--${categoryClass(log.category)}`} aria-hidden="true" />
                  <div className="activity-entry-copy">
                    <p className="activity-title">{log.description}</p>
                    <span className={`category-tag category-tag--${categoryClass(log.category)}`}>
                      {categoryLabel(log.category)}
                    </span>
                  </div>
                </div>
                <span className="activity-value">{log.co2Kg.toFixed(2)} kg CO₂e</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-state">Your first entry will appear here. Start with one small, everyday activity.</p>
        )}
      </section>
    </main>
  );
}
