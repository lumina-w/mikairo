import { Pill } from '@/shared/ui/atoms/pill';
import { CoinIcon } from '@/shared/ui/atoms/svg.gen';

export function WalletBalanceCard({
  title,
  balance,
  earnTitle,
  rewards,
}: {
  title: string;
  balance: string;
  earnTitle: string;
  rewards: string[];
}) {
  return (
    <section
      aria-labelledby="shop-balance"
      className="flex flex-col gap-3 rounded-sheet bg-gold-soft p-5"
    >
      <h2 id="shop-balance" className="text-sm font-medium text-gold-text">
        {title}
      </h2>
      <p className="flex items-center gap-3 text-4xl font-semibold tracking-tight text-ink tabular-nums">
        <CoinIcon width={36} height={36} aria-hidden="true" />
        {balance}
      </p>
      <div>
        <h3 className="sr-only">{earnTitle}</h3>
        <ul className="flex flex-wrap gap-1.5">
          {rewards.map((reward) => (
            <li key={reward}>
              <Pill>{reward}</Pill>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
