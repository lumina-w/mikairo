/**
 * For a column that stretches its buttons. A button that is loading or disabled with a reason sits
 * inside the wrapper of its Tooltip, which would take the stretch in its place: the button keeps
 * the width it has while idle.
 */
export const stretchedActions = '[&>[data-tooltip-trigger]>button]:w-full';
