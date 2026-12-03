import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';

import { shareFile } from './export';
import { buildMonthlyHtml, type MonthlyReportData } from './monthly-html';

export { buildMonthlyHtml };
export type { MonthlyReportData };

export async function shareMonthlyPdf(data: MonthlyReportData): Promise<string> {
  const html = buildMonthlyHtml(data);
  const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
  const dir = new Directory(Paths.document, 'receipts-out');
  if (!dir.exists) dir.create({ idempotent: true, intermediates: true });
  const target = new File(dir, `NotaKu-${data.monthLabel.replace(/\s+/g, '-')}.pdf`);
  await target.write(await new File(uri).bytes());
  await shareFile(target.uri, 'application/pdf', 'Kirim laporan bulanan');
  return target.uri;
}
