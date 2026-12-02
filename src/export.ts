import { fmtAmounts, type Section } from './shopping';

export interface ListExport {
  title: string; // z. B. „Einkaufsliste KW 50“
  subtitle: string; // Datumsbereich
  dishes: string[];
  sections: Section[];
}

export function listToText(x: ListExport): string {
  const out: string[] = [`${x.title} · ${x.subtitle}`, ''];
  for (const s of x.sections) {
    out.push(`— ${s.area.toUpperCase()} —`);
    for (const l of s.lines) {
      const a = fmtAmounts(l);
      out.push(a ? `${l.item}: ${a}` : l.item);
    }
    out.push('');
  }
  return out.join('\n').trim();
}

export async function shareText(title: string, text: string): Promise<'shared' | 'copied' | 'cancelled'> {
  if (navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  await copyText(text);
  return 'copied';
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
}

export async function listToPdf(x: ListExport, filename: string) {
  (await buildPdf(x)).save(filename);
}

export async function buildPdf(x: ListExport) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 18, colGap = 10;
  const colW = (W - 2 * M - colGap) / 2;
  const accent: [number, number, number] = [180, 73, 43];

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(x.title, M, 24);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(110);
  doc.text(x.subtitle, M, 31);

  let y = 40;
  if (x.dishes.length) {
    doc.setFontSize(9);
    const dishText = doc.splitTextToSize('Gerichte: ' + x.dishes.join(' · '), W - 2 * M);
    doc.text(dishText, M, y);
    y += dishText.length * 4.2 + 4;
  }
  doc.setTextColor(0);

  // zweispaltig, Spalte für Spalte füllen
  const top = y;
  const bottom = 285;
  let col = 0;
  const xOf = () => M + col * (colW + colGap);
  const next = (need: number) => {
    if (y + need <= bottom) return;
    if (col === 0) {
      col = 1;
      y = top;
    } else {
      doc.addPage();
      col = 0;
      y = 20;
    }
  };

  for (const s of x.sections) {
    next(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...accent);
    doc.text(s.area.toUpperCase(), xOf(), y);
    doc.setTextColor(0);
    y += 6;
    doc.setFont('helvetica', 'normal');
    for (const l of s.lines) {
      const amt = fmtAmounts(l);
      doc.setFontSize(10.5);
      const nameLines = doc.splitTextToSize(l.item, colW - 30);
      const h = Math.max(nameLines.length * 4.6, 4.6) + 2.2;
      next(h);
      const cx = xOf();
      doc.setDrawColor(150);
      doc.rect(cx, y - 3.3, 3.6, 3.6);
      doc.text(nameLines, cx + 6, y);
      if (amt) {
        doc.setTextColor(90);
        doc.setFontSize(9.5);
        doc.text(amt, cx + colW, y, { align: 'right' });
        doc.setTextColor(0);
      }
      y += h;
    }
    y += 3;
  }
  return doc;
}
