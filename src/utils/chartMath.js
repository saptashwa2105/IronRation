/**
 * IronRation Chart Math Engine
 * Provides chronological Exponential Moving Average (EMA) smoothing and date-accurate Linear Regression Trajectory forecasting.
 */

const MS_PER_DAY = 86400000;

/**
 * Format a Date instance into local YYYY-MM-DD calendar date (prevents UTC midnight off-by-one bugs).
 */
export function getLocalDateKey(date = new Date()) {
  const d = date instanceof Date && !isNaN(date.getTime()) ? date : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Parse a YYYY-MM-DD (or ISO) string into UTC midnight milliseconds to avoid timezone day-shifts.
 */
export function parseDateUtcMs(dateValue) {
  if (!dateValue) return null;
  if (typeof dateValue === 'string') {
    const match = dateValue.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return Date.UTC(year, month - 1, day);
      }
    }
  }
  const parsed = new Date(dateValue);
  if (isNaN(parsed.getTime())) return null;
  return Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
}

/**
 * Format UTC midnight ms to YYYY-MM-DD key.
 */
function formatDateKey(utcMs) {
  return new Date(utcMs).toISOString().split('T')[0];
}

/**
 * Aggregate valid weigh-in entries by calendar date (averaging same-day duplicates)
 * and return chronologically ascending daily records.
 */
export function aggregateDailyWeighIns(historyData) {
  if (!Array.isArray(historyData) || historyData.length === 0) return [];

  const buckets = new Map();

  historyData.forEach((item, index) => {
    const weight = Number(item?.weight);
    if (isNaN(weight) || !isFinite(weight) || weight <= 0) return;

    const dateMs = parseDateUtcMs(item?.date);
    if (dateMs === null) return;

    const key = formatDateKey(dateMs);
    if (!buckets.has(key)) {
      buckets.set(key, { date: key, dateMs, weights: [], orderHint: index });
    }
    buckets.get(key).weights.push(weight);
  });

  return Array.from(buckets.values())
    .map(bucket => {
      const sum = bucket.weights.reduce((acc, val) => acc + val, 0);
      return {
        date: bucket.date,
        dateMs: bucket.dateMs,
        weight: sum / bucket.weights.length,
        sampleCount: bucket.weights.length,
      };
    })
    .sort((a, b) => a.dateMs - b.dateMs);
}

/**
 * Calculate Exponential Moving Average (EMA) chronologically (oldest -> newest)
 * while preserving the caller's original input index positions.
 */
export function calculateEMA(data, period = 7) {
  if (!data || !Array.isArray(data) || data.length === 0) return [];

  const validIndexed = data
    .map((item, originalIdx) => {
      const w = Number(item?.weight);
      const dateMs = parseDateUtcMs(item?.date);
      return {
        item,
        originalIdx,
        dateMs,
        weight: !isNaN(w) && isFinite(w) && w > 0 ? w : null,
      };
    });

  // Process chronologically: oldest date first; for ties preserve earlier-recorded order (higher index when newest-first)
  const chronological = [...validIndexed]
    .filter(entry => entry.weight !== null)
    .sort((a, b) => {
      if (a.dateMs !== null && b.dateMs !== null && a.dateMs !== b.dateMs) {
        return a.dateMs - b.dateMs;
      }
      return b.originalIdx - a.originalIdx;
    });

  const result = new Array(data.length);
  const k = 2 / (period + 1);

  if (chronological.length > 0) {
    let currentEma = chronological[0].weight;
    chronological.forEach(entry => {
      currentEma = entry.weight * k + currentEma * (1 - k);
      result[entry.originalIdx] = {
        ...entry.item,
        rawWeight: entry.weight,
        smoothedWeight: Number(currentEma.toFixed(2)),
      };
    });
  }

  for (let i = 0; i < data.length; i++) {
    if (!result[i]) {
      const raw = Number(data[i]?.weight);
      const validW = !isNaN(raw) && isFinite(raw) && raw > 0 ? Number(raw.toFixed(2)) : null;
      result[i] = {
        ...data[i],
        rawWeight: validW,
        smoothedWeight: validW,
      };
    }
  }

  return result;
}

/**
 * Compute date-accurate linear regression trajectory and projected goal reach date.
 * Never fabricates goalWeightKg or currentWeightKg when calibration metrics are missing.
 */
export function calculateLinearTrajectory(historyData, goalWeightKg = null, currentWeightKg = null) {
  const rawGoal = goalWeightKg !== null && goalWeightKg !== undefined && goalWeightKg !== '' ? Number(goalWeightKg) : NaN;
  const rawCurrent = currentWeightKg !== null && currentWeightKg !== undefined && currentWeightKg !== '' ? Number(currentWeightKg) : NaN;
  const goalW = !isNaN(rawGoal) && isFinite(rawGoal) && rawGoal > 0 ? rawGoal : null;
  const currentW = !isNaN(rawCurrent) && isFinite(rawCurrent) && rawCurrent > 0 ? rawCurrent : null;

  const dailyPoints = aggregateDailyWeighIns(historyData);
  const distinctDays = dailyPoints.length;
  const spanDays = distinctDays >= 2
    ? Math.round((dailyPoints[distinctDays - 1].dateMs - dailyPoints[0].dateMs) / MS_PER_DAY)
    : 0;

  if (goalW === null || currentW === null) {
    return {
      hasValidTrend: false,
      status: 'insufficient',
      distinctDays,
      spanDays,
      slopePerDay: null,
      slopePerWeek: null,
      projectionPoints: [],
      daysToGoal: null,
      targetReachDate: 'Calibration Pending',
      insufficientReason:
        'Complete profile calibration (current and target weight) and log weigh-ins across 2+ distinct dates to forecast.',
    };
  }

  // Require at least 2 distinct calendar dates spanning >= 1 day
  if (distinctDays < 2 || spanDays < 1) {
    return {
      hasValidTrend: false,
      status: 'insufficient',
      distinctDays,
      spanDays,
      slopePerDay: null,
      slopePerWeek: null,
      projectionPoints: [],
      daysToGoal: null,
      targetReachDate: 'Awaiting Distinct Dates',
      insufficientReason:
        Array.isArray(historyData) && historyData.length >= 2 && distinctDays <= 1
          ? 'Multiple weigh-ins on the same date cannot establish a multi-day trend. Log weights on at least 2 distinct dates.'
          : 'Trajectory forecasting requires at least 2 weigh-in logs over distinct dates. Log entries over time to calibrate your linear regression timeline.',
    };
  }

  // Ordinary Least Squares using actual elapsed days since earliest weigh-in date
  const baseMs = dailyPoints[0].dateMs;
  const n = dailyPoints.length;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumX2 = 0;

  dailyPoints.forEach(point => {
    const xDays = (point.dateMs - baseMs) / MS_PER_DAY;
    const yWeight = point.weight;
    sumX += xDays;
    sumY += yWeight;
    sumXY += xDays * yWeight;
    sumX2 += xDays * xDays;
  });

  const denominator = n * sumX2 - sumX * sumX;
  const slopePerDay = denominator !== 0 ? (n * sumXY - sumX * sumY) / denominator : 0;
  const safeSlopePerDay = !isNaN(slopePerDay) && isFinite(slopePerDay) ? slopePerDay : 0;
  const slopePerWeek = Number((safeSlopePerDay * 7).toFixed(2));

  // Anchor future forecast to max(latest log date, local today) so projected dates never fall in the past
  const latestLogMs = dailyPoints[dailyPoints.length - 1].dateMs;
  const now = new Date();
  const todayUtcMs = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const projectionAnchorMs = Math.max(latestLogMs, todayUtcMs);

  const projectionPoints = [];
  for (let week = 1; week <= 16; week++) {
    const projMs = projectionAnchorMs + week * 7 * MS_PER_DAY;
    const projDate = new Date(projMs);
    const projectedWeight = Math.max(35, Number((currentW + safeSlopePerDay * (week * 7)).toFixed(2)));
    projectionPoints.push({
      date: formatDateKey(projMs),
      displayDate: projDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
      projectedWeight,
      weekOffset: week,
    });
  }

  const weightDiff = goalW - currentW;

  // Already at goal weight
  if (Math.abs(weightDiff) < 0.05) {
    return {
      hasValidTrend: true,
      status: 'achieved',
      distinctDays,
      spanDays,
      slopePerDay: Number(safeSlopePerDay.toFixed(4)),
      slopePerWeek,
      projectionPoints,
      daysToGoal: 0,
      targetReachDate: 'Goal Reached',
    };
  }

  // Flat trend (< ~0.01 kg/week)
  if (Math.abs(safeSlopePerDay) < 0.0015) {
    return {
      hasValidTrend: true,
      status: 'flat',
      distinctDays,
      spanDays,
      slopePerDay: Number(safeSlopePerDay.toFixed(4)),
      slopePerWeek,
      projectionPoints,
      daysToGoal: null,
      targetReachDate: 'Plateau (Flat Trend)',
    };
  }

  // Trend moving away from goal weight
  if (weightDiff * safeSlopePerDay <= 0) {
    return {
      hasValidTrend: true,
      status: 'diverging',
      distinctDays,
      spanDays,
      slopePerDay: Number(safeSlopePerDay.toFixed(4)),
      slopePerWeek,
      projectionPoints,
      daysToGoal: null,
      targetReachDate: 'Trend Diverging',
    };
  }

  // Valid converging trajectory
  const rawDaysToGoal = Math.max(1, Math.round(weightDiff / safeSlopePerDay));
  let targetReachDate;

  if (rawDaysToGoal > 1825) {
    targetReachDate = '> 5 Years (Gradual Pace)';
  } else {
    const reachDate = new Date(projectionAnchorMs + rawDaysToGoal * MS_PER_DAY);
    targetReachDate = !isNaN(reachDate.getTime())
      ? reachDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
      : 'Long-Term Horizon';
  }

  return {
    hasValidTrend: true,
    status: 'on_track',
    distinctDays,
    spanDays,
    slopePerDay: Number(safeSlopePerDay.toFixed(4)),
    slopePerWeek,
    projectionPoints,
    daysToGoal: rawDaysToGoal,
    targetReachDate,
  };
}
