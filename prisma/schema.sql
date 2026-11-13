-- LEE local SQLite schema.
-- Prisma schema remains the source of truth. This DDL mirrors prisma/schema.prisma
-- so that `bun prisma/init-db.ts` can create the local database in sandboxes
-- where the Prisma schema engine cannot spawn a child process.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS "DailyBudget" (
  "key" TEXT NOT NULL PRIMARY KEY,
  "day" TEXT NOT NULL,
  "used" INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS "User" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "username" TEXT NOT NULL,
  "displayName" TEXT NOT NULL,
  "email" TEXT,
  "emailVerifiedAt" DATETIME,
  "passwordHash" TEXT NOT NULL,
  "avatarUrl" TEXT,
  "bio" TEXT,
  "school" TEXT DEFAULT '西南财经大学',
  "college" TEXT,
  "major" TEXT,
  "grade" TEXT,
  "role" TEXT NOT NULL DEFAULT 'USER',
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "banReason" TEXT,
  "contribution" INTEGER NOT NULL DEFAULT 0,
  "reputation" INTEGER NOT NULL DEFAULT 0,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastSeenAt" DATETIME,
  "notifyEmail" TEXT,
  "notifyEmailVerifiedAt" DATETIME,
  "notifyEmailConfirmationSentAt" DATETIME,
  "notifyBrowser" INTEGER NOT NULL DEFAULT 0,
  "notifyEmailOn" INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS "User_username_key" ON "User"("username");
CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email");
CREATE INDEX IF NOT EXISTS "User_contribution_idx" ON "User"("contribution");
CREATE INDEX IF NOT EXISTS "User_status_idx" ON "User"("status");

CREATE TABLE IF NOT EXISTS "Session" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "token" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "userAgent" TEXT,
  "ipHash" TEXT,
  "expiresAt" DATETIME NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Session_token_key" ON "Session"("token");
CREATE INDEX IF NOT EXISTS "Session_userId_idx" ON "Session"("userId");
CREATE INDEX IF NOT EXISTS "Session_expiresAt_idx" ON "Session"("expiresAt");

CREATE TABLE IF NOT EXISTS "Course" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "code" TEXT,
  "college" TEXT,
  "credits" REAL,
  "summary" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "Course_slug_key" ON "Course"("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "Course_name_key" ON "Course"("name");
CREATE INDEX IF NOT EXISTS "Course_name_idx" ON "Course"("name");

CREATE TABLE IF NOT EXISTS "Category" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "icon" TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "Category_slug_key" ON "Category"("slug");
CREATE INDEX IF NOT EXISTS "Category_sortOrder_idx" ON "Category"("sortOrder");

CREATE TABLE IF NOT EXISTS "Tag" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "useCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "Tag_slug_key" ON "Tag"("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "Tag_name_key" ON "Tag"("name");
CREATE INDEX IF NOT EXISTS "Tag_useCount_idx" ON "Tag"("useCount");

CREATE TABLE IF NOT EXISTS "Post" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "slug" TEXT NOT NULL,
  "seq" INTEGER,
  "kind" TEXT NOT NULL DEFAULT 'RESOURCE',
  "title" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "body" TEXT,
  "authorId" TEXT NOT NULL,
  "courseId" TEXT,
  "categoryId" TEXT,
  "resourceType" TEXT,
  "license" TEXT NOT NULL DEFAULT 'ORIGINAL',
  "priceCents" INTEGER NOT NULL DEFAULT 0,
  "contact" TEXT,
  "externalUrl" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PUBLISHED',
  "moderationNote" TEXT,
  "hiddenAt" DATETIME,
  "pinned" INTEGER NOT NULL DEFAULT 0,
  "coverImageUrl" TEXT,
  "goodsCondition" TEXT,
  "location" TEXT,
  "tradeMethod" TEXT,
  "stock" INTEGER NOT NULL DEFAULT 1,
  "shippingFeeCents" INTEGER NOT NULL DEFAULT 0,
  "salesCount" INTEGER NOT NULL DEFAULT 0,
  "subSide" TEXT,
  "subSlotId" TEXT,
  "subDate" TEXT,
  "subPeriods" INTEGER,
  "direction" TEXT NOT NULL DEFAULT 'SELL',
  "viewCount" INTEGER NOT NULL DEFAULT 0,
  "downloadCount" INTEGER NOT NULL DEFAULT 0,
  "likeCount" INTEGER NOT NULL DEFAULT 0,
  "favoriteCount" INTEGER NOT NULL DEFAULT 0,
  "commentCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Post_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Post_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "Post_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Post_slug_key" ON "Post"("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "Post_seq_key" ON "Post"("seq");
CREATE INDEX IF NOT EXISTS "Post_status_kind_createdAt_idx" ON "Post"("status", "kind", "createdAt");
CREATE INDEX IF NOT EXISTS "Post_status_createdAt_id_idx" ON "Post"("status", "createdAt", "id");
CREATE INDEX IF NOT EXISTS "Post_kind_status_subDate_createdAt_id_idx" ON "Post"("kind", "status", "subDate", "createdAt", "id");
CREATE INDEX IF NOT EXISTS "Post_status_updatedAt_idx" ON "Post"("status", "updatedAt");
CREATE INDEX IF NOT EXISTS "Post_status_kind_downloadCount_idx" ON "Post"("status", "kind", "downloadCount");
CREATE INDEX IF NOT EXISTS "Post_status_kind_likeCount_idx" ON "Post"("status", "kind", "likeCount");
CREATE INDEX IF NOT EXISTS "Post_authorId_createdAt_idx" ON "Post"("authorId", "createdAt");
CREATE INDEX IF NOT EXISTS "Post_courseId_idx" ON "Post"("courseId");
CREATE INDEX IF NOT EXISTS "Post_categoryId_idx" ON "Post"("categoryId");
CREATE INDEX IF NOT EXISTS "Post_pinned_createdAt_idx" ON "Post"("pinned", "createdAt");
-- 代课索引在 init-db.ts 里于 ensureColumn 之后创建（老库先补列再建索引）。

CREATE TABLE IF NOT EXISTS "PostTag" (
  "postId" TEXT NOT NULL,
  "tagId" TEXT NOT NULL,
  PRIMARY KEY ("postId", "tagId"),
  CONSTRAINT "PostTag_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "PostTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "PostTag_tagId_idx" ON "PostTag"("tagId");

CREATE TABLE IF NOT EXISTS "Asset" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "postId" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "storageKey" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "checksum" TEXT,
  "downloadCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Asset_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "Asset_postId_idx" ON "Asset"("postId");
CREATE INDEX IF NOT EXISTS "Asset_checksum_idx" ON "Asset"("checksum");

CREATE TABLE IF NOT EXISTS "Comment" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "postId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "replyToId" TEXT,
  "body" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'VISIBLE',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Comment_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Comment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Comment_replyToId_fkey" FOREIGN KEY ("replyToId") REFERENCES "Comment"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "Comment_postId_createdAt_idx" ON "Comment"("postId", "createdAt");
CREATE INDEX IF NOT EXISTS "Comment_authorId_idx" ON "Comment"("authorId");

CREATE TABLE IF NOT EXISTS "Like" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "postId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Like_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Like_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Like_postId_userId_key" ON "Like"("postId", "userId");
CREATE INDEX IF NOT EXISTS "Like_userId_createdAt_idx" ON "Like"("userId", "createdAt");

CREATE TABLE IF NOT EXISTS "Favorite" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "postId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Favorite_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Favorite_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Favorite_postId_userId_key" ON "Favorite"("postId", "userId");
CREATE INDEX IF NOT EXISTS "Favorite_userId_createdAt_idx" ON "Favorite"("userId", "createdAt");

CREATE TABLE IF NOT EXISTS "Download" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "postId" TEXT NOT NULL,
  "assetId" TEXT,
  "userId" TEXT,
  "visitorHash" TEXT,
  "ipHash" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Download_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Download_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "Download_postId_createdAt_idx" ON "Download"("postId", "createdAt");
CREATE INDEX IF NOT EXISTS "Download_userId_createdAt_idx" ON "Download"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "Download_visitorHash_idx" ON "Download"("visitorHash");
CREATE INDEX IF NOT EXISTS "Download_postId_visitorHash_createdAt_idx" ON "Download"("postId", "visitorHash", "createdAt");
CREATE TABLE IF NOT EXISTS "PostView" (
  "postId" TEXT NOT NULL,
  "visitorHash" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("postId", "visitorHash"),
  CONSTRAINT "PostView_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "PostView_createdAt_idx" ON "PostView"("createdAt");
CREATE INDEX IF NOT EXISTS "PostView_postId_visitorHash_idx" ON "PostView"("postId", "visitorHash");


CREATE TABLE IF NOT EXISTS "Report" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "targetType" TEXT NOT NULL,
  "targetId" TEXT NOT NULL,
  "targetLabel" TEXT,
  "postId" TEXT,
  "reporterId" TEXT,
  "reason" TEXT NOT NULL,
  "detail" TEXT,
  "contact" TEXT,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "openKey" TEXT,
  "handledById" TEXT,
  "handledAt" DATETIME,
  "handleNote" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Report_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "Report_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "Report_handledById_fkey" FOREIGN KEY ("handledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "Report_status_createdAt_idx" ON "Report"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "Report_targetType_targetId_idx" ON "Report"("targetType", "targetId");
CREATE INDEX IF NOT EXISTS "Report_postId_idx" ON "Report"("postId");
CREATE INDEX IF NOT EXISTS "Report_reporterId_targetType_targetId_idx" ON "Report"("reporterId", "targetType", "targetId");
CREATE UNIQUE INDEX IF NOT EXISTS "Report_openKey_key" ON "Report"("openKey");

CREATE TABLE IF NOT EXISTS "MarketStat" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "date" TEXT NOT NULL,
  "newPosts" INTEGER NOT NULL DEFAULT 0,
  "newUsers" INTEGER NOT NULL DEFAULT 0,
  "downloads" INTEGER NOT NULL DEFAULT 0,
  "views" INTEGER NOT NULL DEFAULT 0,
  "comments" INTEGER NOT NULL DEFAULT 0,
  "likes" INTEGER NOT NULL DEFAULT 0,
  "favorites" INTEGER NOT NULL DEFAULT 0,
  "reportsOpened" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "MarketStat_date_key" ON "MarketStat"("date");
CREATE INDEX IF NOT EXISTS "MarketStat_date_idx" ON "MarketStat"("date");
CREATE TABLE IF NOT EXISTS "Order" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "orderNo" TEXT NOT NULL,
  "buyerId" TEXT NOT NULL,
  "sellerId" TEXT NOT NULL,
  "postId" TEXT,
  "title" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "unitPriceCents" INTEGER NOT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "shippingFeeCents" INTEGER NOT NULL DEFAULT 0,
  "totalCents" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "deliveryType" TEXT,
  "contact" TEXT,
  "address" TEXT,
  "remark" TEXT,
  "cancelReason" TEXT,
  "acceptedAt" DATETIME,
  "buyerCompletedAt" DATETIME,
  "sellerCompletedAt" DATETIME,
  "completedAt" DATETIME,
  "cancelledAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Order_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Order_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Order_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Order_orderNo_key" ON "Order"("orderNo");
CREATE INDEX IF NOT EXISTS "Order_buyerId_createdAt_idx" ON "Order"("buyerId", "createdAt");
CREATE INDEX IF NOT EXISTS "Order_sellerId_createdAt_idx" ON "Order"("sellerId", "createdAt");
CREATE INDEX IF NOT EXISTS "Order_status_createdAt_idx" ON "Order"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "Order_postId_idx" ON "Order"("postId");

CREATE TABLE IF NOT EXISTS "OrderMessage" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "orderId" TEXT NOT NULL,
  "senderId" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrderMessage_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "OrderMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "OrderMessage_orderId_createdAt_idx" ON "OrderMessage"("orderId", "createdAt");

CREATE TABLE IF NOT EXISTS "Review" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "orderId" TEXT NOT NULL,
  "postId" TEXT,
  "authorId" TEXT NOT NULL,
  "targetUserId" TEXT NOT NULL,
  "rating" INTEGER NOT NULL,
  "body" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Review_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Review_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "Review_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Review_targetUserId_fkey" FOREIGN KEY ("targetUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Review_orderId_key" ON "Review"("orderId");
CREATE INDEX IF NOT EXISTS "Review_targetUserId_createdAt_idx" ON "Review"("targetUserId", "createdAt");
CREATE INDEX IF NOT EXISTS "Review_postId_idx" ON "Review"("postId");

CREATE TABLE IF NOT EXISTS "SubstituteOrder" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "sourcePostId" TEXT,
  "courseId" TEXT,
  "courseName" TEXT NOT NULL,
  "campus" TEXT NOT NULL,
  "location" TEXT NOT NULL,
  "startsAt" DATETIME NOT NULL,
  "endsAt" DATETIME NOT NULL,
  "rewardCents" INTEGER NOT NULL,
  "note" TEXT,
  "side" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "publisherId" TEXT NOT NULL,
  "takerId" TEXT,
  "deadlineAt" DATETIME NOT NULL,
  "matchedAt" DATETIME,
  "completedAt" DATETIME,
  "cancelledAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SubstituteOrder_sourcePostId_fkey" FOREIGN KEY ("sourcePostId") REFERENCES "Post"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "SubstituteOrder_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "SubstituteOrder_publisherId_fkey" FOREIGN KEY ("publisherId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SubstituteOrder_takerId_fkey" FOREIGN KEY ("takerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "SubstituteOrder_status_idx" ON "SubstituteOrder"("status");
CREATE INDEX IF NOT EXISTS "SubstituteOrder_publisherId_status_idx" ON "SubstituteOrder"("publisherId", "status");
CREATE INDEX IF NOT EXISTS "SubstituteOrder_takerId_status_idx" ON "SubstituteOrder"("takerId", "status");
CREATE INDEX IF NOT EXISTS "SubstituteOrder_courseId_idx" ON "SubstituteOrder"("courseId");

CREATE TABLE IF NOT EXISTS "Notice" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "href" TEXT NOT NULL,
  "wantBrowser" INTEGER NOT NULL DEFAULT 0,
  "pushedAt" DATETIME,
  "emailedAt" DATETIME,
  "emailError" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Notice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "Notice_userId_pushedAt_idx" ON "Notice"("userId", "pushedAt");
CREATE INDEX IF NOT EXISTS "Notice_userId_pushedAt_createdAt_idx" ON "Notice"("userId", "pushedAt", "createdAt");
CREATE INDEX IF NOT EXISTS "Notice_userId_createdAt_idx" ON "Notice"("userId", "createdAt");
