import { CommentStatus } from "../../../generated/prisma/enums";
import { prisma } from "../../lib/prisma";

const createComment = async (payload: {
  content: string;
  postId: string;
  authorId: string;
  parentId?: string;
}) => {
  const postData = await prisma.post.findUnique({
    where: { id: payload.postId },
    select: { id: true },
  });

  if (!postData) {
    throw new Error("Post not found");
  }

  if (payload.parentId) {
    const parentComment = await prisma.comment.findUnique({
      where: { id: payload.parentId },
      select: { id: true },
    });

    if (!parentComment) {
      throw new Error("Parent comment not found");
    }
  }

  const result = await prisma.comment.create({
    data: {
      ...payload,
    },
  });
  return result;
};

const getCommentById = async (id: string) => {
  const comment = await prisma.comment.findUnique({
    where: { id },
    include: {
      post: { select: { id: true, title: true, views: true } },
    },
  });
  return comment;
};

const getCommentsByAuthor = async (authorId: string) => {
  const comments = await prisma.comment.findMany({
    where: { authorId },
    orderBy: { createdAt: "desc" },
    include: {
      post: { select: { id: true, title: true } },
    },
  });
  return comments;
};

// 1. nijer comment delete korte parbe
// 2. login thakte hobe
// 3. tar nijer comment kina ta check korte hobe
const deleteChildComments = async (tx: any, parentId: string) => {
  const children = await tx.comment.findMany({
    where: { parentId },
    select: { id: true },
  });

  for (const child of children) {
    await deleteChildComments(tx, child.id);
    await tx.comment.delete({ where: { id: child.id } });
  }
};

const deleteComment = async (id: string, authorId: string) => {
  return await prisma.$transaction(async (tx) => {
    const comment = await tx.comment.findUnique({
      where: { id },
      select: { id: true, authorId: true, parentId: true },
    });

    if (!comment || comment.authorId !== authorId) {
      throw new Error("Comment not found");
    }

    // 🔥 If parent comment → delete all children
    if (comment.parentId === null) {
      await deleteChildComments(tx, comment.id);
    }

    // 🔥 Delete the comment itself
    return await tx.comment.delete({
      where: { id: comment.id },
    });
  });
};

const updateComment = async (
  commentId: string,
  data: { content?: string; status?: CommentStatus },
  authorId: string,
) => {
  // 1️⃣ Comment exists + author check
  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    select: { id: true, authorId: true },
  });

  if (!comment || comment.authorId !== authorId) {
    throw new Error("Comment not found or unauthorized");
  }

  // 2️⃣ Empty update protection
  if (!data.content && !data.status) {
    throw new Error("Nothing to update");
  }

  // 3️⃣ Update comment
  const updatedComment = await prisma.comment.update({
    where: { id: commentId },
    data: {
      ...(data.content && { content: data.content }),
      ...(data.status && { status: data.status }),
    },
  });

  return updatedComment;
};

const moderateComment = async (id: string, data: { status: CommentStatus }) => {
  const commentData = await prisma.comment.findUniqueOrThrow({
    where: { id },
    select: { id: true, status: true },
  });

  if (commentData.status === data.status) {
    throw new Error(`Your provided status ${data.status} is already updated`);
  }

  return await prisma.comment.update({
    where: { id },
    data: {
      status: data.status,
    },
  });
};

export const CommentService = {
  createComment,
  getCommentById,
  getCommentsByAuthor,
  deleteComment,
  updateComment,
  moderateComment,
};
