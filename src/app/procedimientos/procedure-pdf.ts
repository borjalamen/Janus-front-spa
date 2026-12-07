import type { Procedure, ProcedureStep } from '../procedure.service';

export interface ProcedurePdfOptions {
  t: (key: string, params?: Record<string, unknown>) => string;
  locale: string;
  formatEnvironment: (entorno: string) => string;
}

type Rgb = [number, number, number];
type FontStyle = 'normal' | 'bold' | 'italic';

interface PdfImage {
  dataUrl: string;
  widthPt: number;
  heightPt: number;
}

interface FieldLayout {
  label: string;
  labelWidth: number;
  lines: string[];
}

interface StepBlock {
  bar: string[];
  fields: FieldLayout[];
  description: string[];
  image: PdfImage | null;
  imageMissing: boolean;
}

// Colores, márgenes y pie como en el PDF de estimaciones (estimacion.ts)
const BLUE: Rgb = [22, 63, 107];
const WHITE: Rgb = [255, 255, 255];
const TEXT: Rgb = [40, 50, 60];
const MUTED: Rgb = [100, 100, 100];
const RULE: Rgb = [210, 215, 220];

const LOGO_SRC = '/assets/images/7dRimV7.png';
const LOGO_SIZE = 60;
const LOGO_Y = 20;
const MARGIN = 40;
const HEADER_TOP = 40; // la primera página empieza junto al logo
const BODY_TOP = 92; // el resto de páginas deja libre la zona del logo
const BOTTOM_MARGIN = 52; // el pie va debajo de esta línea
const FIELD_LINE = 13;
const STEP_GAP = 14;
const MIN_CONTENT_AFTER_BAR = 40; // evita dejar la cabecera de un paso sola al pie de página
const MAX_IMAGE_HEIGHT = 380;
const MAX_IMAGE_SIDE_PX = 1600;
const PX_TO_PT = 0.75;

// La fuente estándar de jsPDF solo cubre Latín-1: los símbolos se sustituyen por equivalentes y el resto por '?'
const SYMBOL_MAP: Record<string, string> = {
  '–': '-', '—': '-', '‘': "'", '’': "'", '“': '"', '”': '"', '…': '...', '•': '-',
  '€': 'EUR', '→': '->', '←': '<-', '↔': '<->', '✓': 'OK', '✔': 'OK', '✅': 'OK',
  '✗': 'X', '✘': 'X', '❌': 'X', '⚠': '!'
};

function toPdfText(text: string): string {
  return Array.from(text.normalize('NFC'), ch => {
    const mapped = SYMBOL_MAP[ch];
    if (mapped !== undefined) return mapped;
    if (ch === '\t') return '    ';
    const code = ch.codePointAt(0) ?? 0;
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) return ch;
    if (code === 0xfe0f || code === 0x200d) return '';
    return '?';
  }).join('');
}

// Las imágenes se pasan a JPEG sobre fondo blanco (la transparencia se volvería negra) y se limitan en tamaño para que el PDF no pese demasiado
async function loadImage(src: string): Promise<PdfImage | null> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`No se pudo cargar la imagen ${src}`));
      el.src = src;
    });
    const { naturalWidth: w, naturalHeight: h } = img;
    if (!w || !h) return null;
    const scale = Math.min(1, MAX_IMAGE_SIDE_PX / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return {
      dataUrl: canvas.toDataURL('image/jpeg', 0.92),
      widthPt: w * PX_TO_PT,
      heightPt: h * PX_TO_PT
    };
  } catch (err) {
    console.warn('No se ha podido incluir una imagen en el PDF del procedimiento:', err);
    return null;
  }
}

export async function buildProcedurePdf(proc: Procedure, options: ProcedurePdfOptions): Promise<Blob> {
  const { default: JsPdf } = await import('jspdf');
  const doc = new JsPdf({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - MARGIN * 2;
  const bottom = pageHeight - BOTTOM_MARGIN;
  const { t } = options;
  const steps: ProcedureStep[] = proc.steps ?? [];
  const title = (proc.titulo ?? '').trim() || t('PROCEDURES_PDF.UNTITLED');

  const logo = await loadImage(LOGO_SRC);
  const stepImages = await Promise.all(steps.map(step => (step.imageUrl ? loadImage(step.imageUrl) : Promise.resolve(null))));

  let y = HEADER_TOP;
  const fill = (c: Rgb) => doc.setFillColor(c[0], c[1], c[2]);
  const stroke = (c: Rgb) => doc.setDrawColor(c[0], c[1], c[2]);
  const ink = (c: Rgb) => doc.setTextColor(c[0], c[1], c[2]);
  const font = (size: number, style: FontStyle = 'normal') => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
  };
  const newPage = () => {
    doc.addPage();
    y = BODY_TOP;
  };
  const ensureSpace = (height: number) => {
    if (y + height > bottom) newPage();
  };

  const wrap = (text: string, size: number, width: number, style: FontStyle = 'normal'): string[] => {
    font(size, style);
    return text.split(/\r?\n/).flatMap(raw => {
      const line = toPdfText(raw);
      return line.trim() ? doc.splitTextToSize(line, width) : [''];
    });
  };

  const drawLines = (lines: string[], size: number, lineHeight: number, style: FontStyle, rgb: Rgb) => {
    font(size, style);
    ink(rgb);
    for (const line of lines) {
      ensureSpace(lineHeight);
      doc.text(line, MARGIN, y + size);
      y += lineHeight;
    }
  };

  const field = (label: string, value: string | null | undefined): FieldLayout => {
    const labelText = `${toPdfText(label)}: `;
    font(9.5, 'bold');
    const labelWidth = doc.getTextWidth(labelText);
    return { label: labelText, labelWidth, lines: wrap((value ?? '').trim() || '-', 9.5, contentWidth - labelWidth) };
  };

  const drawField = (f: FieldLayout) => {
    f.lines.forEach((line, i) => {
      ensureSpace(FIELD_LINE);
      if (i === 0) {
        font(9.5, 'bold');
        ink(MUTED);
        doc.text(f.label, MARGIN, y + 9.5);
      }
      font(9.5);
      ink(TEXT);
      doc.text(line, MARGIN + f.labelWidth, y + 9.5);
      y += FIELD_LINE;
    });
  };

  const formatDate = (value?: string): string => {
    if (!value) return '';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(options.locale);
  };

  const imageBox = (image: PdfImage) => {
    const scale = Math.min(1, contentWidth / image.widthPt, MAX_IMAGE_HEIGHT / image.heightPt);
    return { w: image.widthPt * scale, h: image.heightPt * scale };
  };

  const blockHeight = (b: StepBlock): number => {
    const bar = b.bar.length * 15 + 10 + 8;
    const fields = b.fields.reduce((sum, f) => sum + f.lines.length * FIELD_LINE, 0);
    const description = b.description.length ? 4 + b.description.length * 14 : 0;
    const image = b.image ? imageBox(b.image).h + 6 : b.imageMissing ? 12 + 6 : 0;
    return bar + fields + description + image + STEP_GAP;
  };

  const drawBlock = (b: StepBlock) => {
    const barHeight = b.bar.length * 15 + 10;
    ensureSpace(barHeight + 8 + MIN_CONTENT_AFTER_BAR);
    fill(BLUE);
    doc.rect(MARGIN, y, contentWidth, barHeight, 'F');
    font(11, 'bold');
    ink(WHITE);
    b.bar.forEach((line, i) => doc.text(line, MARGIN + 8, y + 16 + i * 15));
    y += barHeight + 8;

    b.fields.forEach(drawField);
    if (b.description.length) {
      y += 4;
      drawLines(b.description, 10, 14, 'normal', TEXT);
    }
    if (b.image) {
      const box = imageBox(b.image);
      ensureSpace(box.h + 6);
      doc.addImage(b.image.dataUrl, 'JPEG', MARGIN, y, box.w, box.h);
      stroke(RULE);
      doc.setLineWidth(0.5);
      doc.rect(MARGIN, y, box.w, box.h, 'S');
      y += box.h + 6;
    } else if (b.imageMissing) {
      drawLines([t('PROCEDURES_PDF.IMAGE_UNAVAILABLE')], 9, 12, 'italic', MUTED);
      y += 6;
    }

    y += STEP_GAP;
    stroke(RULE);
    doc.setLineWidth(0.5);
    doc.line(MARGIN, y - STEP_GAP / 2, pageWidth - MARGIN, y - STEP_GAP / 2);
  };

  // Portada: título junto al logo y datos del procedimiento
  drawLines(wrap(title, 20, contentWidth - LOGO_SIZE - 20, 'bold'), 20, 25, 'bold', BLUE);
  y = Math.max(y, BODY_TOP);

  const author = proc.createdByUsername && proc.createdByEmail
    ? `${proc.createdByUsername} (${proc.createdByEmail})`
    : proc.createdByUsername || proc.createdByEmail || '';
  const headerFields = [
    field(t('PROCEDURES_SECTION.FIELD_DEPARTMENT'), proc.departamento),
    field(t('PROCEDURES_SECTION.FIELD_ENV'), proc.entorno ? options.formatEnvironment(proc.entorno) : ''),
    field(t('PROCEDURES_PDF.CREATED'), formatDate(proc.createdAt)),
    field(t('PROCEDURES_PDF.AUTHOR'), author),
    field(t('PROCEDURES_SECTION.FIELD_TAGS'), (proc.tags ?? []).join(', '))
  ];
  headerFields.forEach(drawField);

  if ((proc.descripcion ?? '').trim()) {
    y += 8;
    drawLines(wrap(proc.descripcion ?? '', 10.5, contentWidth), 10.5, 15, 'normal', TEXT);
  }

  y += 10;
  stroke(BLUE);
  doc.setLineWidth(1);
  doc.line(MARGIN, y, pageWidth - MARGIN, y);
  y += 18;

  drawLines(wrap(t('PROCEDURES_SECTION.STEPS_COUNT', { count: steps.length }), 14, contentWidth, 'bold'), 14, 19, 'bold', BLUE);
  y += 4;
  if (steps.length === 0) {
    drawLines(wrap(t('PROCEDURES_SECTION.NO_STEPS'), 10, contentWidth, 'italic'), 10, 14, 'italic', MUTED);
  }

  // Cada paso se mantiene junto si cabe en una página
  const blocks: StepBlock[] = steps.map((step, i) => {
    const image = stepImages[i];
    const fields = [field(t('PROCEDURES_SECTION.RESPONSIBLE'), step.responsable), field(t('PROCEDURES_PDF.METHOD'), step.metodo)];
    if (step.entorno) fields.push(field(t('PROCEDURES_SECTION.FIELD_ENV'), options.formatEnvironment(step.entorno)));
    if (step.tags?.length) fields.push(field(t('PROCEDURES_SECTION.FIELD_TAGS'), step.tags.join(', ')));
    const heading = `${t('PROCEDURES_PDF.STEP')} ${i + 1}${step.titulo ? `: ${step.titulo}` : ''}`;
    return {
      bar: wrap(heading, 11, contentWidth - 16, 'bold'),
      fields,
      description: (step.descripcion ?? '').trim() ? wrap(step.descripcion ?? '', 10, contentWidth) : [],
      image,
      imageMissing: !image && !!step.imageUrl
    };
  });
  blocks.forEach(b => {
    const need = blockHeight(b);
    if (y + need > bottom && need <= bottom - BODY_TOP) newPage();
    drawBlock(b);
  });

  const today = new Date().toLocaleDateString(options.locale);
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    if (logo) {
      doc.addImage(logo.dataUrl, 'JPEG', pageWidth - MARGIN - LOGO_SIZE, LOGO_Y, LOGO_SIZE, LOGO_SIZE, 'janushub-logo');
    }
    font(8.5);
    ink(MUTED);
    doc.text(toPdfText(t('PROCEDURES_PDF.FOOTER', { date: today })), MARGIN, pageHeight - 30);
    doc.text(toPdfText(t('PROCEDURES_PDF.PAGE', { page: p, total: pageCount })), pageWidth - MARGIN, pageHeight - 30, { align: 'right' });
  }

  doc.setProperties({ title: toPdfText(title), creator: 'JanusHub' });
  return doc.output('blob');
}
