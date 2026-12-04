import { useState } from 'react';
import type { ReactionType } from '../types/commentReaction';
import { reactToComment } from '../services/commentService';
import { ThumbsUp, ThumbsDown } from 'lucide-react';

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
  const [prevProps, setPrevProps] = useState({ userReaction, likes, dislikes });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (
    prevProps.userReaction !== userReaction ||
    prevProps.likes !== likes ||
    prevProps.dislikes !== dislikes
  ) {
    setPrevProps({ userReaction, likes, dislikes });
    setReaction(userReaction);
    setLikeCount(likes);
    setDislikeCount(dislikes);
  }

  const handleReaction = async (type: ReactionType) => {
    if (loading) return;

    const prevReaction = reaction;
    const prevLikes = likeCount;
    const prevDislikes = dislikeCount;

    setError(null);

    if (prevReaction === type) {
      setReaction(null);
      if (type === 'LIKE') setLikeCount((c) => Math.max(0, c - 1));
      else setDislikeCount((c) => Math.max(0, c - 1));
    } else {
      setReaction(type);
      if (type === 'LIKE') {
        setLikeCount((c) => c + 1);
        if (prevReaction === 'DISLIKE') setDislikeCount((c) => Math.max(0, c - 1));
      } else {
        setDislikeCount((c) => c + 1);
        if (prevReaction === 'LIKE') setLikeCount((c) => Math.max(0, c - 1));
      }
    }

    try {
      setLoading(true);

      const result = await reactToComment(projectId, taskId, commentId, type);

      setReaction(result.userReaction);
      setLikeCount(result.likes);
      setDislikeCount(result.dislikes);
    } catch (err) {
      console.error('Failed to react to comment:', err);
      setReaction(prevReaction);
      setLikeCount(prevLikes);
      setDislikeCount(prevDislikes);
      setError('Failed to update reaction');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-3 flex items-center gap-4">
      <button
        type="button"
        disabled={loading}
        aria-pressed={reaction === 'LIKE'}
        onClick={() => handleReaction('LIKE')}
        className={`flex items-center gap-1.5 text-sm transition ${reaction === 'LIKE'
          ? 'text-blue-600 font-semibold'
          : 'text-gray-500 hover:text-blue-600'
          }`}
      >
        <ThumbsUp
          size={12}
          fill={reaction === 'LIKE' ? 'currentColor' : 'none'}
        />
        <span>{likeCount}</span>
      </button>

      <button
        type="button"
        disabled={loading}
        aria-pressed={reaction === 'DISLIKE'}
        onClick={() => handleReaction('DISLIKE')}
        className={`flex items-center gap-1.5 text-sm transition ${reaction === 'DISLIKE'
          ? 'text-red-600 font-semibold'
          : 'text-gray-500 hover:text-red-600'
          }`}
      >
        <ThumbsDown
          size={12}
          fill={reaction === 'DISLIKE' ? 'currentColor' : 'none'}
        />
        <span>{dislikeCount}</span>
      </button>

      {error && <span className="text-xs text-red-500">{error}</span>}
    </div>
  );
}

export default CommentReactions;
