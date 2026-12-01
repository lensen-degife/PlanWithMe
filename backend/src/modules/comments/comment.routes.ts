import {Router} from "express"
import {authenticate} from "../../middleware/auth.middleware"
import {createCommentController, getCommentsController, updateCommentsController, deleteCommentController, reactToComment} from "../comments/comment.controller"
import {createCommentSchema, updateCommentSchema, commentReactionSchema} from './comment.validation'
import {validate} from '../../middleware/validate.middleware'
const router = Router({mergeParams: true});

router.use(authenticate);

router.post('/',validate(createCommentSchema), createCommentController);
router.get('/', getCommentsController);
router.patch('/:commentId',validate(updateCommentSchema), updateCommentsController);
router.delete('/:commentId', deleteCommentController)
router.post('/:commentId/reaction', authenticate, validate(commentReactionSchema), reactToComment)

export default router;