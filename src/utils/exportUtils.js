/**
 * IronRation Tactical Export & Communication Utilities
 * Generates PDF posters (lazy-loading PDF dependencies on demand) and WhatsApp dispatches
 */

/**
 * Export a DOM element as a high-resolution print-ready A4 PDF
 */
export async function exportToPdf(elementId, filename = 'IronRation-Tactical-Schedule.pdf') {
  const element = document.getElementById(elementId);
  if (!element) {
    console.error(`Element #${elementId} not found for PDF export.`);
    return false;
  }

  try {
    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
      import('html2canvas'),
      import('jspdf'),
    ]);

    const resolvedBg =
      (typeof window !== 'undefined' && document.body
        ? window.getComputedStyle(document.body).backgroundColor
        : '') || '#121411';

    // Generate high-resolution canvas matching active Dark/Light theme
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      backgroundColor: resolvedBg,
      logging: false,
      windowWidth: element.scrollWidth,
    });

    const imgData = canvas.toDataURL('image/png');
    
    // Create PDF (A4 dimensions)
    const pdf = new jsPDF({
      orientation: canvas.width > canvas.height ? 'landscape' : 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    
    // Calculate aspect ratio fit
    const imgProps = pdf.getImageProperties(imgData);
    const imgRatio = imgProps.width / imgProps.height;
    const pageRatio = pdfWidth / pdfHeight;

    let renderWidth = pdfWidth - 20; // 10mm margins
    let renderHeight = renderWidth / imgRatio;

    if (renderHeight > pdfHeight - 20) {
      renderHeight = pdfHeight - 20;
      renderWidth = renderHeight * imgRatio;
    }

    const xOffset = (pdfWidth - renderWidth) / 2;
    const yOffset = (pdfHeight - renderHeight) / 2;

    pdf.addImage(imgData, 'PNG', xOffset, yOffset, renderWidth, renderHeight);
    pdf.save(filename);
    return true;
  } catch (err) {
    console.error('PDF generation error:', err);
    return false;
  }
}

/**
 * Format and copy today's ration briefing for WhatsApp dispatch
 */
export function formatWhatsAppRationBriefing({
  day = 'Monday',
  user = {},
  todayMeals = {},
  todayTotals = {},
  macroTargets = {}
}) {
  const userName = user?.name || 'Cadet';
  const userWeight = user?.weight != null && Number(user.weight) > 0 ? Number(user.weight) : null;
  const userGoal = user?.goal === 'cut'
    ? 'Lean Cut Protocol (2.0g/kg)'
    : user?.goal === 'bulk'
      ? 'Mass Bulk Protocol (1.8g/kg)'
      : 'Goal Calibration Pending';
  const targetProtein = macroTargets?.protein ?? null;
  const targetCalories = macroTargets?.calories ?? null;
  const proteinGap = targetProtein !== null ? Math.max(0, targetProtein - (todayTotals?.protein || 0)) : null;

  const formatMealItems = (items) => {
    if (!items || !Array.isArray(items) || items.length === 0) return '• No rations logged.';
    return items.map(i => `• ${i.name} (${i.protein}g P, ${i.calories} kcal)`).join('\n');
  };

  const text = `🛡️ *IRONRATION COMBAT RATION DISPATCH*
📅 *Day:* ${day}
👤 *Cadet:* ${userName} (${userWeight !== null ? `${userWeight}kg` : 'Weight Unset'})
🎯 *Directive:* ${userGoal}
---------------------------------
🍳 *BREAKFAST:*
${formatMealItems(todayMeals.Breakfast)}

🍛 *LUNCH:*
${formatMealItems(todayMeals.Lunch)}

☕ *SNACKS:*
${formatMealItems(todayMeals.Snacks)}

🍽️ *DINNER:*
${formatMealItems(todayMeals.Dinner)}
---------------------------------
📊 *DAILY TELEMETRY:*
🔥 Calories: *${todayTotals?.calories || 0} / ${targetCalories !== null ? `${targetCalories} kcal` : '--'}*
🥩 Protein: *${todayTotals?.protein || 0}g / ${targetProtein !== null ? `${targetProtein}g` : '--'}*
${proteinGap === null ? 'ℹ️ *CALIBRATION:* Complete profile metrics to unlock protein targets.' : proteinGap > 0 ? `⚠️ *DEFICIT TO COVER:* +${proteinGap}g Protein (Check Hostel Hacks!)` : '✅ *MPS LOCKED:* Daily Protein Target 100% Met!'}
💧 *Hydration:* ${userWeight !== null ? `${(userWeight * 0.048).toFixed(1)}L Target` : 'Weight calibration pending'}
---------------------------------
⚔️ _Fuel. Strength. Survival._
https://ironration.app`;

  return text;
}

/**
 * Copy formatted daily ration directly to clipboard for WhatsApp
 */
export async function copyDailyRationWhatsApp(params) {
  const text = formatWhatsAppRationBriefing(params);
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    } else {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      const successful = document.execCommand('copy');
      textArea.remove();
      return successful;
    }
  } catch (err) {
    console.error('Failed to copy to clipboard:', err);
    return false;
  }
}

