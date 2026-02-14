import express, { NextFunction, Request, Response, Router } from "express";
import { PostController } from "./post.controller";
import authMiddleware, { UserRole } from "../../lib/middlewares/auth";

const router = express.Router();

router.post("/", authMiddleware(UserRole.USER), PostController.createPost);
router.get("/", PostController.getPosts);
router.get("/stats", PostController.getStats);
router.get(
  "/my-posts",
  authMiddleware(UserRole.USER, UserRole.ADMIN),
  PostController.getMyPosts,
);
router.get("/:id", PostController.getPostById);
router.patch(
  "/:postId",
  authMiddleware(UserRole.USER, UserRole.ADMIN),
  PostController.updatePost,
);
router.delete(
  "/:postId",
  authMiddleware(UserRole.USER, UserRole.ADMIN),
  PostController.deletePost,
);

export const postRouter: Router = router;
