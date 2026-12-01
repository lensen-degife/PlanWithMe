export type ReactionType = 'LIKE' | 'DISLIKE';

export interface CommentReactionSummary {
  commentId: string;
  likes: number;
  dislikes: number;
  userReaction: ReactionType | null;
}