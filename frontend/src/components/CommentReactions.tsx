import { useState } from 'react';
import type { ReactionType } from '../types/commentReaction';
import { reactToComment } from '../services/commentService';
import { ThumbsUp, ThumbsDown } from 'lucide-react'

interface CommentReactionsProps {
  projectId: string;
  taskId: string;
  commentId: string;
  likes: number;
  dislikes: number;
  userReaction: ReactionType | null;
}

function CommentReactions({
  projectId,
  taskId,
  commentId,
  likes = 0,
  dislikes = 0,
  userReaction
}: CommentReactionsProps) {

  const [reaction, setReaction] = useState(userReaction);
  const [likeCount, setLikeCount] = useState(likes);
  const [dislikeCount, setDislikeCount] = useState(dislikes);
  const [loading, setLoading] = useState(false);

  const handleReaction = async (type: ReactionType) => {
    if (loading) return;

    try {
      setLoading(true);

      const result = await reactToComment(projectId, taskId, commentId, type);

      setReaction(result.userReaction);
      setLikeCount(result.likes);
      setDislikeCount(result.dislikes);
    } catch (error) {
      console.error('Failed to react to comment:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-3 flex items-center gap-4">
      <button
        type="button"
        disabled={loading}
        onClick={() => handleReaction('LIKE')}
        className={`flex items-center gap-1.5 text-sm transition ${reaction === 'LIKE'
          ? 'text-blue-600 font-semibold'
          : 'text-gray-500 hover:text-blue-600'
          }`}
      >
        <ThumbsUp size={12} />
        <span>{likeCount}</span>
      </button>

      <div className='flex gap-1'>

        <button
          type="button"
          disabled={loading}
          onClick={() => handleReaction('DISLIKE')}
          className={`flex items-center gap-1.5 text-sm transition ${reaction === 'DISLIKE'
            ? 'text-red-600 font-semibold'
            : 'text-gray-500 hover:text-red-600'
            }`}
        >
          <ThumbsDown size={12} />
          <span>{dislikeCount}</span>
        </button>
      </div>
    </div>
  )

}

export default CommentReactions;