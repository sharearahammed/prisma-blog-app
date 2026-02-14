import { NextFunction, Request, Response } from "express";
import { PostService } from "./post.service";
import { PostStatus } from "../../../generated/prisma/enums";
import paginationSortingHelper from "../../helpers/paginationSortingHelper";
import { UserRole } from "../../lib/middlewares/auth";

const createPost = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    const result = await PostService.createPost(req.body, user.id as string);
    res.status(201).json(result);
  } catch (error) {
    console.log(error);
    next(error);
  }
};

const getPosts = async (req: Request, res: Response) => {
  try {
    const { search } = req.query;

    const searchString = typeof search === "string" ? search : undefined;

    const tags = req.query.tags ? (req.query.tags as string).split(",") : [];

    const isFeatured = req.query.isFeatured
      ? req.query.isFeatured === "true"
        ? true
        : req.query.isFeatured === "false"
          ? false
          : undefined
      : undefined;

    const status = req.query.status as PostStatus | undefined;

    const authorId = req.query.authorId as string | undefined;

    const { page, limit, skip, sortBy, sortOrder } = paginationSortingHelper(
      req.query,
    );

    const posts = await PostService.getPosts({
      search: searchString,
      tags,
      isFeatured,
      status,
      authorId,
      page,
      limit,
      skip,
      sortBy,
      sortOrder,
    });
    res.status(200).json(posts);
  } catch (error) {
    console.log(error);
    res.status(400).json({
      error: "Failed to retrieve posts",
      details: error,
    });
  }
};

const getPostById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!id || typeof id !== "string") {
      return res.status(400).json({
        error: "Invalid Post ID",
      });
    }

    const result = await PostService.getPostById(id);

    res.status(200).json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Failed to retrieve post",
    });
  }
};

const getMyPosts = async (req: Request, res: Response) => {
  try {
    const author = req.user;

    if (!author) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const result = await PostService.getMyPosts(author.id as string);

    res.status(200).json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Failed to retrieve my posts",
    });
  }
};

const updatePost = async (req: Request, res: Response) => {
  try {
    const author = req.user;
    const { postId } = req.params;
    const isAdmin = author?.role === "ADMIN";

    if (!author) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const result = await PostService.updatePost(
      postId as string,
      req.body,
      author.id as string,
      isAdmin,
    );

    res.status(200).json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Failed to update post",
      details: error,
    });
  }
};

const deletePost = async (req: Request, res: Response) => {
  try {
    const author = req.user;
    const { postId } = req.params;
    const isAdmin = author?.role === UserRole.ADMIN;

    if (!author) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    await PostService.deletePost(
      postId as string,
      author.id as string,
      isAdmin,
    );

    res
      .status(200)
      .json({ success: true, message: "Post deleted successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Failed to delete post",
      details: error,
    });
  }
};

const getStats = async (req: Request, res: Response) => {
  try {
    const stats = await PostService.getStats();

    res.status(200).json(stats);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Failed to retrieve stats",
      details: error,
    });
  }
};

export const PostController = {
  createPost,
  getPosts,
  getPostById,
  getMyPosts,
  updatePost,
  deletePost,
  getStats,
};
