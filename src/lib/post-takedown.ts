type TakedownSnapshot = {
  id: string;
  authorId: string;
  status: string;
  moderationNote: string | null;
};

export function ownerTakedownUpdateWhere(post: TakedownSnapshot, userId: string) {
  if (post.authorId !== userId) return null;

  if (post.status === "PUBLISHED") {
    return { id: post.id, authorId: userId, status: "PUBLISHED" as const };
  }

  if (post.status === "HIDDEN" && post.moderationNote === null) {
    return {
      id: post.id,
      authorId: userId,
      status: "HIDDEN" as const,
      moderationNote: null,
    };
  }

  return null;
}
