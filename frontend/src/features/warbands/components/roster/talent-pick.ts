/** What the lad's got talent picks: who joins the heroes, his skill lists, and who makes room. */
export type TalentPick = { memberId: string | null; lists: string[]; dismissId: number | null };

export const NO_TALENT_PICK: TalentPick = { memberId: null, lists: [], dismissId: null };
