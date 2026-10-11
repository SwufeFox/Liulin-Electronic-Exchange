export type ContributionInteraction = "like" | "favorite";

export function contributionDelta(interaction: ContributionInteraction, adding: boolean): number {
  const points = interaction === "like" ? 1 : 2;
  return adding ? points : -points;
}
