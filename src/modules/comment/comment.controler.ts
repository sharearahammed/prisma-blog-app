import { Request, Response } from "express";
import { CommentService } from "./comment.service";

const createComment = async (req: Request, res: Response) => {
  try {
    const user = req.user; // Assuming user info is attached to the request by auth middleware
    req.body.authorId = user?.id; // Set the authorId to the authenticated user's ID
    const result = await CommentService.createComment(req.body);
    res.status(201).json(result);
  } catch (error) {
    console.log(error);
    res.status(400).json({
      error: "Comment creation failed",
      details: error,
    });
  }
};

const getCommentById = async (req: Request, res: Response) => {
  try {
    const { commentId } = req.params;
    const result = await CommentService.getCommentById(commentId as string);
    res.status(200).json(result);
  } catch (error) {
    console.log(error);
    res.status(400).json({
      error: "Comment retrieval failed",
      details: error,
    });
  }
};

const getCommentsByAuthor = async (req: Request, res: Response) => {
  try {
    const { authorId } = req.params;
    const result = await CommentService.getCommentsByAuthor(authorId as string);
    res.status(200).json(result);
  } catch (error) {
    console.log(error);
    res.status(400).json({
      error: "Comment retrieval failed",
      details: error,
    });
  }
};

const deleteComment = async (req: Request, res: Response) => {
  try {
    const author = req.user; // Assuming user info is attached to the request by auth middleware
    if (!author) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const { commentId } = req.params;

    const result = await CommentService.deleteComment(
      commentId as string,
      author.id as string,
    );

    res.status(200).json(result);
  } catch (error) {
    console.log(error);
    res.status(400).json({
      error: "Comment deletion failed",
      details: error,
    });
  }
};

const updateComment = async (req: Request, res: Response) => {
  try {
    const author = req.user; // Assuming user info is attached to the request by auth middleware
    if (!author) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const { commentId } = req.params;
    const result = await CommentService.updateComment(
      commentId as string,
      req.body,
      author.id as string,
    );

    res.status(200).json(result);
  } catch (error) {
    console.log(error);
    res.status(400).json({
      error: "Comment update failed",
      details: error,
    });
  }
};

const moderateComment = async (req: Request, res: Response) => {
  try {
    const { commentId } = req.params;
    const result = await CommentService.moderateComment(
      commentId as string,
      req.body,
    );
    res.status(200).json(result);
  } catch (error: any) {
    const errorMessage =
      error instanceof Error ? error.message : "Comment moderation failed";
    console.log(error);
    res.status(400).json({
      error: errorMessage,
      details: error,
    });
  }
};

export const CommentController = {
  createComment,
  getCommentById,
  getCommentsByAuthor,
  deleteComment,
  updateComment,
  moderateComment,
};
