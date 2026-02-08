import express, { NextFunction, Request, Response, Router } from "express";
import { PostController } from "./post.controller";
import authMiddleware, { UserRole } from "../../lib/middlewares/auth";

const router = express.Router();

router.post("/", authMiddleware(UserRole.USER), PostController.createPost);
router.get("/", PostController.getPosts);
router.get("/:id", PostController.getPostById);

export const postRouter: Router = router;
