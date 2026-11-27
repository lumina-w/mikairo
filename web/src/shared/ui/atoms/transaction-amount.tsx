export function TransactionAmount({ positive, value }: { positive: boolean; value: string }) {
  return (
    <span
      className={
        positive
          ? 'font-semibold text-success-text tabular-nums'
          : 'font-semibold text-ink tabular-nums'
      }
    >
      {positive ? '+' : '−'}
      {value}
    </span>
  );
}
