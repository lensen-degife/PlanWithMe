import { z } from "zod";

export const createCommentSchema = z.object({
  content: z.string().min(1).max(2000),
});

export const updateCommentSchema = z.object({
  content: z.string().min(1).max(2000),
});

export const commentReactionSchema = z.object({
  type: z.enum(['LIKE', 'DISLIKE'])
});