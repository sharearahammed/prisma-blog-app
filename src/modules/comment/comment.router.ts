import express, { NextFunction, Request, Response, Router } from "express";
import { CommentController } from "./comment.controler";
import authMiddleware, { UserRole } from "../../lib/middlewares/auth";

const router = express.Router();

router.post(
  "/",
  authMiddleware(UserRole.USER, UserRole.ADMIN),
  CommentController.createComment,
);

router.get("/:commentId", CommentController.getCommentById);

router.get("/author/:authorId", CommentController.getCommentsByAuthor);

router.delete(
  "/:commentId",
  authMiddleware(UserRole.USER, UserRole.ADMIN),
  CommentController.deleteComment,
);
router.patch(
  "/:commentId",
  authMiddleware(UserRole.USER, UserRole.ADMIN),
  CommentController.updateComment,
);

router.patch(
  "/:commentId/moderate",
  authMiddleware(UserRole.ADMIN),
  CommentController.moderateComment,
);

export const commentRouter: Router = router;
