import { useState } from 'react';
import { organizeFrom, type ReportOrganize } from '@/features/reports/report-organize';

const ORGANIZE_KEY = 'kairo.reportOrganize';

function storedOrganize(): ReportOrganize {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(ORGANIZE_KEY) ?? '{}');
    return organizeFrom(typeof stored === 'object' && stored !== null ? stored : {});
  } catch {
    return organizeFrom({});
  }
}

/** How the parts of a report are organized, remembered on this device as in Today and Calendar. */
export function useReportOrganize(): [ReportOrganize, (next: ReportOrganize) => void] {
  const [organize, setOrganize] = useState(storedOrganize);
  return [
    organize,
    (next) => {
      setOrganize(next);
      try {
        localStorage.setItem(ORGANIZE_KEY, JSON.stringify(next));
      } catch {
        /* Storage unavailable: the choice lasts while the page is open. */
      }
    },
  ];
}
