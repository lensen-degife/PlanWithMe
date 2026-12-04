import api from './api';
import type { ReactionType, CommentReactionSummary } from '../types/commentReaction'

export interface TaskComment {
  id: string;
  content: string;
  taskId: string;
  authorId: string;
  createdAt: string;
  author: {
    id: string;
    name: string;
    email: string;
  };
  likes: number;
  dislikes: number;
  userReaction: 'LIKE' | 'DISLIKE' | null;
}

export const getTaskComments = async (
  projectId: string,
  taskId: string
): Promise<TaskComment[]> => {
  const response = await api.get(
    `/projects/${projectId}/tasks/${taskId}/comments`
  );

  return response.data.data;
};

export const createTaskComment = async (
  projectId: string,
  taskId: string,
  content: string
): Promise<TaskComment> => {
  const response = await api.post(
    `/projects/${projectId}/tasks/${taskId}/comments`,
    { content }
  );

  return response.data.data;
};

export const updateTaskComment = async (
  projectId: string,
  taskId: string,
  commentId: string,
  content: string
): Promise<TaskComment> => {
  const response = await api.patch(
    `/projects/${projectId}/tasks/${taskId}/comments/${commentId}`,
    { content }
  );

  return response.data.data;
};

export const deleteTaskComment = async (
  projectId: string,
  taskId: string,
  commentId: string
): Promise<void> => {
  await api.delete(
    `/projects/${projectId}/tasks/${taskId}/comments/${commentId}`
  );
};

export const reactToComment = async (
  projectId: string,
  taskId: string,
  commentId: string,
  type: ReactionType
): Promise<CommentReactionSummary> => {
  const response = await api.post(
    `/projects/${projectId}/tasks/${taskId}/comments/${commentId}/reaction`,
    { type }
  );
  return response.data.reaction;
};