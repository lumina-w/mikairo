/** The board of the vision with the objectives of one life area. */
export const visionAreaPath = (area: string) =>
  `/vision?${new URLSearchParams({ view: 'board', area })}`;
