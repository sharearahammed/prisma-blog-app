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
    const post = await tx.post.findUnique({
      where: { id },
      include: {
        _count: {
          select: { comments: true },
        },
      },
    });

    if (!post) {
      return null; // 🚫 post না থাকলে safe exit
    }

    // ✅ post আছে, এখন views increment
    await tx.post.update({
      where: { id },
      data: {
        views: { increment: 1 },
      },
    });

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

const getMyPosts = async (authorId: string) => {
  await prisma.user.findUniqueOrThrow({
    where: { id: authorId, status: "ACTIVE" },
    select: {
      id: true,
    },
  });

  const result = await prisma.post.findMany({
    where: { authorId },
    orderBy: { createdAt: "desc" },
    include: {
      _count: {
        select: { comments: true },
      },
    },
  });

  // const total = await prisma.post.aggregate({
  //   _count: {
  //     id: true,
  //   },
  //   where: { authorId },
  // });

  // return {
  //   data: result,
  //   total,
  // };
  return result;
};

const updatePost = async (
  postId: string,
  data: Partial<Post>,
  authorId: string,
  isAdmin: boolean,
) => {
  const postData = await prisma.post.findUniqueOrThrow({
    where: { id: postId },
    select: { id: true, authorId: true },
  });

  if (!isAdmin && postData.authorId !== authorId) {
    throw new Error("Unauthorized to update this post");
  }

  if (!isAdmin) {
    delete data.isFeatured;
  }

  return await prisma.post.update({
    where: { id: postId },
    data,
  });
};

// **
// 1. user - nijer create kora post delete korte parbe
// 2. admin - sob post delete korte parbe

const deletePost = async (
  postId: string,
  authorId: string,
  isAdmin: boolean,
) => {
  const postData = await prisma.post.findUniqueOrThrow({
    where: { id: postId },
    select: { id: true, authorId: true },
  });

  if (!isAdmin && postData.authorId !== authorId) {
    throw new Error("Unauthorized to delete this post");
  }

  // ✅ delete related comments first
  await prisma.comment.deleteMany({
    where: { postId },
  });

  // ✅ then delete post
  return await prisma.post.delete({
    where: { id: postId },
  });
};

const getStats = async () => {
  // postCount, publishedPost, draftPost, totalComments, totalViews
  return await prisma.$transaction(async (tx) => {
    const [
      totalPosts,
      publishedPosts,
      draftPost,
      archivedPost,
      totalComments,

      approvedComments,
      totalUsers,
      adminCount,
      userCount,
      totalViews,
    ] = await Promise.all([
      tx.post.count(),
      tx.post.count({ where: { status: PostStatus.PUBLISHED } }),
      tx.post.count({ where: { status: PostStatus.DRAFT } }),
      tx.post.count({ where: { status: PostStatus.ARCHIVED } }),
      tx.comment.count(),
      tx.comment.count({ where: { status: CommentStatus.APPROVED } }),
      tx.user.count(),
      tx.user.count({ where: { role: "ADMIN" } }),
      tx.user.count({ where: { role: "USER" } }),
      tx.post.aggregate({ _sum: { views: true } }),
    ]);

    return {
      totalPosts,
      publishedPosts,
      draftPost,
      archivedPost,
      totalComments,
      approvedComments,
      totalUsers,
      adminCount,
      userCount,
      totalViews: totalViews._sum.views,
    };
  });
};

export const PostService = {
  createPost,
  getPosts,
  getPostById,
  getMyPosts,
  updatePost,
  deletePost,
  getStats,
};
