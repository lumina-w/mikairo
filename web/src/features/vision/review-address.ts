/** The address of the review of a quarter, or of one of its objectives (flow 25). */
export const reviewAddress = (year: number | string, quarter: number, objective?: string) =>
  `/vision/review/${year}/${quarter}${objective ? `?objective=${objective}` : ''}`;
