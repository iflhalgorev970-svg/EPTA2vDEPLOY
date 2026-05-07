export interface UserProfile {
  userId: string;
  name: string;
  handle: string;
  avatar: string;
  bio: string;
  squad?: string;
  city?: string;
  role: 'user' | 'admin';
  isVerified: boolean;
  isBanned: boolean;
  isEmailVerified: boolean;
  warnings: number;
  createdAt: string;
}

export interface Post {
  id: string;
  content: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  authorVerified?: boolean;
  likesCount: number;
  repostsCount: number;
  commentsCount: number;
  createdAt: string;
}

export interface Like {
  userId: string;
  postId: string;
  createdAt: string;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}
