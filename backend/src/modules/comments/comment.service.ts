import { prisma } from "../../config/prisma";
import { AppError } from '../../utils/AppError'
import { createAuditLog } from '../audit_logs/audit-log.service'
import { ReactionType } from '../../generated/prisma/client';

interface ToggleReactionInput {
    commentId: string;
    userId: string;
    type: ReactionType;
}


export const createComment = async (
    projectId: string,
    taskId: string,
    userId: string,
    content: string
) => {
    return prisma.$transaction(async (tx) => {


        const membership = await tx.projectMember.findUnique({
            where: {
                userId_projectId: {
                    userId,
                    projectId,
                },
            },
        });

        if (!membership) {
            throw new AppError('NOT_PROJECT_MEMBER', 403)
        }

        const task = await tx.task.findFirst({
            where: {
                id: taskId,
                projectId,
            },
        });

        if (!task) {
            throw new AppError('TASK_NOT_FOUND', 404)
        }

        const comment = await tx.comment.create({
            data: {
                content,
                taskId,
                authorId: userId,
            },
            include: {
                author: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
            },
        });

        await createAuditLog({
            actorId: userId,
            projectId,
            action: "CREATE_COMMENT",
            entityType: "COMMENT",
            entityId: comment.id,
            details: {
                taskId: comment.taskId,

            }

        }, tx);

        return {
            comment: {
                ...comment,
                likes: 0,
                dislikes: 0,
                userReaction: null
            }

        };
    })
};

export const getComments = async (projectId: string, taskId: string, userId: string) => {
    const membership = await prisma.projectMember.findUnique({
        where: {
            userId_projectId: {
                userId,
                projectId
            }
        }
    })
    if (!membership) {
        throw new AppError('NO_MEMBERSHIP', 403)
    }
    const task = await prisma.task.findFirst({
        where: {
            id: taskId,
            projectId
        }
    })
    if (!task) {
        throw new AppError('task_not_found', 404)
    }

    const comments = await prisma.comment.findMany({
        where: {
            taskId,
        },
        include: {
            author: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                },
            },

            reactions: {
                select: {
                    userId: true,
                    type: true,
                }
            }

        },
        orderBy: {
            createdAt: "asc"
        }

    });
    const result = comments.map((comment) => {
        const { reactions, ...commentsData } = comment;

        return {
            ...commentsData,
            likes: reactions.filter(r => r.type === 'LIKE').length,
            dislikes: reactions.filter(r => r.type === 'DISLIKE').length,
            userReaction:
                reactions.find(r => r.userId === userId)?.type ?? null
        };
    })
    return { comments: result };
}

export const updateComment = async (
    projectId: string,
    taskId: string,
    commentId: string,
    userId: string,
    content: string
) => {
    return prisma.$transaction(async (tx) => {


        const membership = await tx.projectMember.findUnique({
            where: {
                userId_projectId: {
                    userId,
                    projectId,
                },
            },
        });

        if (!membership) {
            throw new AppError('NOT_PROJECT_MEMBER', 403)
        }

        const comment = await tx.comment.findFirst({
            where: {
                id: commentId,
                taskId,
                task: {
                    projectId,
                },
            },
        });

        if (!comment) {
            throw new AppError('COMMENT_NOT_FOUND', 404)
        }

        if (comment.authorId !== userId) {
            throw new AppError('NOT_COMMENT_AUTHOR', 403)
        }

        const updatedComment = await tx.comment.update({
            where: {
                id: commentId,
            },
            data: {
                content,
            },
            include: {
                author: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
                reactions: {
                    select: {
                        userId: true,
                        type: true,
                    },
                },
            },
        });
        await createAuditLog({
            actorId: userId,
            projectId,
            action: "UPDATE_COMMENT",
            entityType: "COMMENT",
            entityId: commentId,
            details: {
                taskId,
            }
        }, tx)

        const { reactions, ...commentData } = updatedComment;

        return {
            comment: {
                ...commentData,
                likes: reactions.filter(r => r.type === 'LIKE').length,
                dislikes: reactions.filter(r => r.type === 'DISLIKE').length,
                userReaction: reactions.find(r => r.userId === userId)?.type ?? null,
            },
        };
    })
};

export const deleteComment = async (
    projectId: string,
    taskId: string,
    commentId: string,
    userId: string
) => {
    return prisma.$transaction(async (tx) => {

        const membership = await tx.projectMember.findUnique({
            where: {
                userId_projectId: {
                    userId,
                    projectId,
                },
            },
        });

        if (!membership) {
            throw new AppError('NOT_PROJECT_MEMBER', 404)
        }

        const comment = await tx.comment.findFirst({
            where: {
                id: commentId,
                taskId,
                task: {
                    projectId,
                },
            },
        });

        if (!comment) {
            throw new AppError('COMMENT_NOT_FOUND', 404)
        }

        if (comment.authorId !== userId) {
            throw new AppError('NOT_COMMENT_AUTHOR', 403)
        }

        await tx.comment.delete({
            where: {
                id: commentId,
            },
        });

        await createAuditLog({
            actorId: userId,
            projectId,
            action: "DELETE_COMMENT",
            entityType: "COMMENT",
            entityId: commentId,
            details: {
                taskId: taskId,
                deletedBy: userId
            }
        }, tx)
        return {
            success: true,
        };
    })
};


export const toggleCommentReaction = async ({
    commentId,
    userId,
    type
}: ToggleReactionInput) => {
    return prisma.$transaction(async (tx) => {
        // Check whether this user already reacted
        const existingReaction = await tx.commentReaction.findUnique({
            where: {
                userId_commentId: {
                    userId,
                    commentId
                }
            }
        });

        // Same reaction clicked: remove it
        if (existingReaction?.type === type) {
            await tx.commentReaction.delete({
                where: {
                    id: existingReaction.id
                }
            });
        }

        // Different reaction clicked: update it
        else if (existingReaction) {
            await tx.commentReaction.update({
                where: {
                    id: existingReaction.id
                },
                data: { type }
            });
        }

        // No previous reaction: create one
        else {
            await tx.commentReaction.create({
                data: {
                    userId,
                    commentId,
                    type
                }
            });
        }

        // Return updated counts and current user's reaction
        const [likes, dislikes, userReaction] = await Promise.all([
            tx.commentReaction.count({
                where: { commentId, type: 'LIKE' }
            }),
            tx.commentReaction.count({
                where: { commentId, type: 'DISLIKE' }
            }),
            tx.commentReaction.findUnique({
                where: {
                    userId_commentId: {
                        userId,
                        commentId
                    }
                },
                select: { type: true }
            })
        ]);

        return {
            commentId,
            likes,
            dislikes,
            userReaction: userReaction?.type ?? null
        };
    });
};