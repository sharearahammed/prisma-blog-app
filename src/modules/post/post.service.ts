import {
  CommentStatus,
  Post,
  PostStatus,
} from "../../../generated/prisma/client";
import { PostWhereInput } from "../../../generated/prisma/models";
import { prisma } from "../../lib/prisma";

const createPost = async (
  data: Omit<Post, "id" | "createdAt" | "updatedAt">,
  userId: string,
) => {
  const result = await prisma.post.create({
    data: {
      ...data,
      authorId: userId,
    },
  });
  return result;
};

const getPosts = async ({
  search,
  tags,
  isFeatured,
  status,
  authorId,
  page,
  limit,
  skip,
  sortBy,
  sortOrder,
}: {
  search?: string | undefined;
  tags?: string[] | [];
  isFeatured: Boolean | undefined;
  status: PostStatus | undefined;
  authorId: string | undefined;
  page: number;
  limit: number;
  skip: number;
  sortBy: string;
  sortOrder: string;
}) => {
  const andConditions: PostWhereInput[] = [];

  if (search) {
    andConditions.push({
      OR: [
        {
          title: {
            contains: search as string,
            mode: "insensitive",
          },
        },
        {
          content: {
            contains: search as string,
            mode: "insensitive",
          },
        },
        {
          tags: {
            has: search as string,
          },
        },
      ],
    });
  }

  if (tags && tags.length > 0) {
    andConditions.push({
      tags: {
        hasEvery: tags as string[],
      },
    });
  }

  if (typeof isFeatured === "boolean") {
    andConditions.push({
      isFeatured,
    });
  }
  if (status) {
    andConditions.push({
      status,
    });
  }

  if (authorId) {
    andConditions.push({
      authorId,
    });
  }

  const posts = await prisma.post.findMany({
    take: limit,
    skip,
    where: {
      AND: andConditions,
    },
    orderBy: { [sortBy]: sortOrder },
    include: {
      _count: {
        select: { comments: true },
      },
    },
  });

  const total = await prisma.post.count({
    where: {
      AND: andConditions,
    },
  });

  return {
    data: posts,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const getReplies = async (tx: any, parentId: string) => {
  const replies = await tx.comment.findMany({
    where: {
      parentId,
      status: CommentStatus.APPROVED,
    },
    orderBy: { createdAt: "desc" },
  });

  return Promise.all(
    replies.map(async (reply: any) => ({
      ...reply,
      replies: await getReplies(tx, reply.id),
    })),
  );
};

// const getPostById = async (id: string) => {
//   return await prisma.$transaction(async (tx) => {
//     await tx.post.update({
//       where: {
//         id,
//       },
//       data: {
//         views: {
//           increment: 1,
//         },
//       },
//     });

//     const postData = await tx.post.findUnique({
//       where: {
//         id,
//       },
//       include: {
//         comments: {
//           where: { parentId: null, status: CommentStatus.APPROVED },
//           orderBy: { createdAt: "desc" },
//           include: {
//             replies: {
//               where: { status: CommentStatus.APPROVED },
//               orderBy: { createdAt: "desc" },
//               include: {
//                 replies: {
//                   where: { status: CommentStatus.APPROVED },
//                   orderBy: { createdAt: "desc" },
//                 },
//               },
//             },
//           },
//         },
//         _count: {
//           select: {
//             comments: true,
//           },
//         },
//       },
//     });
//     return postData;
//   });
// };

const getPostById = async (id: string) => {
  return await prisma.$transaction(async (tx) => {
    await tx.post.update({
      where: { id },
      data: {
        views: { increment: 1 },
      },
    });

    const post = await tx.post.findUnique({
      where: { id },
      include: {
        _count: {
          select: { comments: true },
        },
      },
    });

    if (!post) return null;

    const comments = await tx.comment.findMany({
      where: {
        postId: id,
        parentId: null,
        status: CommentStatus.APPROVED,
      },
      orderBy: { createdAt: "desc" },
    });

    const commentsWithReplies = await Promise.all(
      comments.map(async (comment) => ({
        ...comment,
        replies: await getReplies(tx, comment.id),
      })),
    );

    return {
      ...post,
      comments: commentsWithReplies,
    };
  });
};

export const PostService = {
  createPost,
  getPosts,
  getPostById,
};
