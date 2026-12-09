import { jsPDF } from "jspdf";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { 
  GYM_EXERCISE_DATABASE, 
  HOME_WORKOUT_ROUTINES, 
  HOME_CUSTOM_EXERCISES 
} from "../src/data/workoutData.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function generatePDF() {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  // Helper function to check page break
  function checkPageBreak(requiredHeight) {
    if (y + requiredHeight > pageHeight - margin) {
      doc.addPage();
      y = margin;
      drawHeader();
    }
  }

  function drawHeader() {
    doc.setFillColor(15, 23, 42); // slate-900
    doc.rect(margin, y, contentWidth, 8, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(248, 250, 252);
    doc.text("IRONRATION // EXERCISE PROTOCOL MASTER LIST", margin + 3, y + 5.5);
    y += 12;
  }

  // Cover / Top Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 28, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(245, 158, 11); // amber-500
  doc.text("IRONRATION", margin, 12);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text("COMPLETE EXERCISE REPERTORY (GYM & HOME)", margin, 19);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text("Target Movements, Anatomy, Protocols & Execution Cues", margin, 24);

  y = 36;

  // SECTION 1: GYM EXERCISES
  doc.setFillColor(245, 158, 11); // amber accent bar
  doc.rect(margin, y, 4, 10, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("PART 1: MASTER GYM EXERCISES (BY MUSCLE GROUP)", margin + 7, y + 7.5);
  y += 15;

  for (const [muscle, exercises] of Object.entries(GYM_EXERCISE_DATABASE)) {
    checkPageBreak(25);
    
    // Muscle Subheader
    doc.setFillColor(241, 245, 249); // slate-100
    doc.roundedRect(margin, y, contentWidth, 7, 1.5, 1.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text(`${muscle.toUpperCase()} (${exercises.length} Movements)`, margin + 3, y + 4.8);
    y += 9;

    for (let i = 0; i < exercises.length; i++) {
      const ex = exercises[i];
      const cueLines = doc.splitTextToSize(`Cue: ${ex.tip}`, contentWidth - 8);
      const cardHeight = 12 + cueLines.length * 3.5;

      checkPageBreak(cardHeight + 2);

      // Card boundary
      doc.setDrawColor(226, 232, 240); // slate-200
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(margin, y, contentWidth, cardHeight, 1, 1, "FD");

      // Bullet accent
      doc.setFillColor(245, 158, 11);
      doc.circle(margin + 3.5, y + 4, 1.2, "F");

      // Exercise Name
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(ex.name, margin + 7, y + 4.5);

      // Target Tag
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`[Target: ${ex.target}]`, margin + 7 + doc.getTextWidth(ex.name) + 3, y + 4.5);

      // Sets & Reps badge on right
      const protocolText = `${ex.sets} Sets x ${ex.reps}`;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(180, 83, 9); // amber-700
      doc.text(protocolText, pageWidth - margin - 3 - doc.getTextWidth(protocolText), y + 4.5);

      // Cue
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text(cueLines, margin + 7, y + 9);

      y += cardHeight + 2;
    }
    y += 2;
  }

  y += 4;
  checkPageBreak(30);

  // SECTION 2: HOME & HOSTEL CALISTHENICS ROUTINES
  doc.setFillColor(168, 85, 247); // purple accent bar
  doc.rect(margin, y, 4, 10, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("PART 2: HOME & HOSTEL CALISTHENICS EXERCISES", margin + 7, y + 7.5);
  y += 15;

  for (const routine of HOME_WORKOUT_ROUTINES) {
    checkPageBreak(25);

    // Routine Header
    doc.setFillColor(243, 232, 255); // purple-100
    doc.roundedRect(margin, y, contentWidth, 8, 1.5, 1.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(107, 33, 168); // purple-800
    doc.text(`${routine.name.toUpperCase()} (${routine.duration} | ${routine.level})`, margin + 3, y + 5.2);
    y += 10;

    for (const ex of routine.exercises) {
      const cueLines = doc.splitTextToSize(`Cue: ${ex.cues}`, contentWidth - 8);
      const cardHeight = 13 + cueLines.length * 3.5;

      checkPageBreak(cardHeight + 2);

      doc.setDrawColor(233, 213, 255); // purple-200
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(margin, y, contentWidth, cardHeight, 1, 1, "FD");

      // Bullet accent
      doc.setFillColor(168, 85, 247);
      doc.circle(margin + 3.5, y + 4, 1.2, "F");

      // Exercise Name
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(ex.name, margin + 7, y + 4.5);

      // Target Tag
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`[${ex.muscle} | Equip: ${ex.gear}]`, margin + 7 + doc.getTextWidth(ex.name) + 3, y + 4.5);

      // Protocol
      const protocolText = `${ex.sets} Sets x ${ex.reps} (${ex.isoHold})`;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(126, 34, 206); // purple-700
      doc.text(protocolText, pageWidth - margin - 3 - doc.getTextWidth(protocolText), y + 4.5);

      // Cue
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text(cueLines, margin + 7, y + 9);

      y += cardHeight + 2;
    }
    y += 3;
  }

  // SECTION 3: HOME CUSTOM SWAP EXERCISES
  checkPageBreak(30);
  doc.setFillColor(14, 165, 233); // sky-500 accent bar
  doc.rect(margin, y, 4, 10, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("PART 3: HOME CUSTOM SWAP EXERCISES", margin + 7, y + 7.5);
  y += 15;

  for (const [group, exercises] of Object.entries(HOME_CUSTOM_EXERCISES)) {
    checkPageBreak(25);

    doc.setFillColor(240, 249, 255); // sky-50
    doc.roundedRect(margin, y, contentWidth, 7, 1.5, 1.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(3, 105, 161);
    doc.text(`BODYWEIGHT / MINIMAL GEAR - ${group.toUpperCase()}`, margin + 3, y + 4.8);
    y += 9;

    for (const ex of exercises) {
      const cueLines = doc.splitTextToSize(`Cue: ${ex.cue}`, contentWidth - 8);
      const cardHeight = 12 + cueLines.length * 3.5;

      checkPageBreak(cardHeight + 2);

      doc.setDrawColor(224, 242, 254);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(margin, y, contentWidth, cardHeight, 1, 1, "FD");

      // Bullet accent
      doc.setFillColor(14, 165, 233);
      doc.circle(margin + 3.5, y + 4, 1.2, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(ex.name, margin + 7, y + 4.5);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`[Equip: ${ex.gear}]`, margin + 7 + doc.getTextWidth(ex.name) + 3, y + 4.5);

      const protocolText = `${ex.sets} Sets x ${ex.reps} (${ex.iso})`;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(2, 132, 199);
      doc.text(protocolText, pageWidth - margin - 3 - doc.getTextWidth(protocolText), y + 4.5);

      doc.setFont("helvetica", "italic");
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text(cueLines, margin + 7, y + 9);

      y += cardHeight + 2;
    }
    y += 2;
  }

  // Add Page Numbers
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(`IronRation Exercise Protocol • Page ${i} of ${totalPages}`, margin, pageHeight - 6);
    const dateStr = "Tactical Cadre Master List";
    doc.text(dateStr, pageWidth - margin - doc.getTextWidth(dateStr), pageHeight - 6);
  }

  const outputPath = path.resolve(__dirname, "../public/IronRation_Exercises_List.pdf");
  const rootOutputPath = path.resolve(__dirname, "../IronRation_Exercises_List.pdf");
  
  const pdfBuffer = Buffer.from(doc.output("arraybuffer"));
  fs.writeFileSync(outputPath, pdfBuffer);
  fs.writeFileSync(rootOutputPath, pdfBuffer);

  console.log("PDF generated successfully at:");
  console.log("1. " + outputPath);
  console.log("2. " + rootOutputPath);
}

generatePDF().catch(err => {
  console.error("Error generating PDF:", err);
  process.exit(1);
});
