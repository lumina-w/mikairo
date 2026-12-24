import * as RadixTooltip from '@radix-ui/react-tooltip';

/** A tooltip whose bubble renders inline, inside its component, where an overflow clips it. */
export function InlineTooltip() {
  return (
    <div className="overflow-hidden">
      <RadixTooltip.Provider>
        <RadixTooltip.Root open>
          <RadixTooltip.Trigger asChild>
            <button type="button">Save</button>
          </RadixTooltip.Trigger>
          <RadixTooltip.Content data-tooltip-content="">Not yet</RadixTooltip.Content>
        </RadixTooltip.Root>
      </RadixTooltip.Provider>
    </div>
  );
}
