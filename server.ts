import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import db from './src/lib/db.ts';

async function startServer() {
  const app = express();
  const PORT = 3000;

  // System API
  app.get('/api/system/status', (req, res) => {
    // Simulated system metrics
    const uptime = Math.floor(process.uptime());
    const load = (Math.random() * 0.5 + 0.1).toFixed(2);
    const ping = Math.floor(Math.random() * 30 + 10);
    const workLevel = 100 - (Math.random() * 5); // 95-100% "work level"
    
    res.json({
      uptime,
      load,
      ping,
      workLevel: workLevel.toFixed(1),
      status: 'operational',
      lastRestart: new Date(Date.now() - uptime * 1000).toISOString(),
      requestsPerMinute: Math.floor(Math.random() * 50 + 10)
    });
  });

  // DB Backup on startup to prevent accidental loss
  try {
    const fs = await import('fs');
    if (fs.existsSync('epta.db')) {
      fs.copyFileSync('epta.db', 'epta.db.bak');
      console.log('[SYSTEM] DB Backup created: epta.db.bak');
    }
  } catch (e) {
    console.error('[SYSTEM] Backup failed:', e);
  }

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Simple migration logic for existing DBs
  const columns = [
    { name: 'role', type: "TEXT DEFAULT 'user'" },
    { name: 'isVerified', type: 'INTEGER DEFAULT 0' },
    { name: 'isBanned', type: 'INTEGER DEFAULT 0' },
    { name: 'warnings', type: 'INTEGER DEFAULT 0' },
    { name: 'verificationCode', type: 'TEXT' },
    { name: 'isEmailVerified', type: 'INTEGER DEFAULT 0' },
    { name: 'telegramId', type: 'TEXT' },
    { name: 'squad', type: 'TEXT' },
    { name: 'city', type: 'TEXT' },
    { name: 'ipAddress', type: 'TEXT' },
    { name: 'hasAcceptedGolden42', type: 'INTEGER DEFAULT 0' }
  ];

  for (const col of columns) {
    try {
      db.prepare(`ALTER TABLE users ADD COLUMN ${col.name} ${col.type}`).run();
    } catch (e) {
      // Ignore if column already exists
    }
  }

  // Messaging Migration
  try {
    db.prepare(`
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        name TEXT,
        isGroup INTEGER DEFAULT 0,
        createdBy TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `).run();
    try {
      db.prepare('ALTER TABLE conversations ADD COLUMN createdBy TEXT').run();
    } catch (e) {}
    
    // Fix legacy data: Set createdBy to the first member if it's NULL
    try {
      const legacyGroups = db.prepare('SELECT id FROM conversations WHERE createdBy IS NULL').all() as any[];
      for (const group of legacyGroups) {
        const firstMember = db.prepare('SELECT userId FROM conversation_members WHERE conversationId = ? ORDER BY joinedAt ASC LIMIT 1').get(group.id) as any;
        if (firstMember) {
          db.prepare('UPDATE conversations SET createdBy = ? WHERE id = ?').run(firstMember.userId, group.id);
        }
      }
    } catch (e) {
      console.error("Legacy creator fix error:", e);
    }

    db.prepare(`
      CREATE TABLE IF NOT EXISTS conversation_members (
        conversationId TEXT NOT NULL,
        userId TEXT NOT NULL,
        joinedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        status TEXT DEFAULT 'accepted', -- 'pending' or 'accepted' for direct chats
        PRIMARY KEY (conversationId, userId),
        FOREIGN KEY (conversationId) REFERENCES conversations(id) ON DELETE CASCADE,
        FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
      )
    `).run();
    try {
      db.prepare("ALTER TABLE conversation_members ADD COLUMN status TEXT DEFAULT 'accepted'").run();
    } catch (e) {}
    db.prepare(`
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        conversationId TEXT NOT NULL,
        senderId TEXT NOT NULL,
        content TEXT NOT NULL,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (conversationId) REFERENCES conversations(id) ON DELETE CASCADE,
        FOREIGN KEY (senderId) REFERENCES users(id) ON DELETE CASCADE
      )
    `).run();
  } catch (e) {
    console.error("Messaging migration error:", e);
  }

  // Seed Admin if not exists
  const adminEmail = 'admin@epta.com';
  const existingAdmin = db.prepare('SELECT * FROM users WHERE email = ?').get(adminEmail);
  if (!existingAdmin) {
    const adminPass = bcrypt.hashSync('admin_epta_42', 10);
    const adminId = 'admin-' + uuidv4().substring(0, 8);
    try {
      db.prepare(`
        INSERT INTO users (id, name, handle, email, password, role, isVerified, isEmailVerified, avatar) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        adminId, 
        'Admin Epta', 
        'admin', 
        adminEmail, 
        adminPass, 
        'admin', 
        1, 
        1, 
        'https://api.dicebear.com/7.x/bottts/svg?seed=admin'
      );
      console.log(`[AUTH] Admin account seeded: ${adminEmail}`);
    } catch (e: any) {
      if (e.message.includes('UNIQUE constraint failed: users.handle')) {
        // Find another handle
        const altHandle = 'admin_' + Math.floor(Math.random() * 1000);
        db.prepare(`
          INSERT INTO users (id, name, handle, email, password, role, isVerified, isEmailVerified, avatar) 
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(adminId, 'Admin Epta', altHandle, adminEmail, adminPass, 'admin', 1, 1, 'https://api.dicebear.com/7.x/bottts/svg?seed=admin');
      } else {
        console.error("Admin seed error:", e);
      }
    }
  }

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ limit: '10mb', extended: true }));

  // Logging middleware
  app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
  });

  // API Routes
  
  // Notification helper
  function createNotification(userId: string, actorId: string, type: 'like' | 'repost' | 'follow' | 'comment' | 'milestone' | 'warning', postId?: string, customContent?: string) {
    if (userId === actorId && type !== 'milestone' && type !== 'warning') return; // Don't notify self unless system message
    const id = uuidv4();
    try {
      db.prepare('INSERT INTO notifications (id, userId, actorId, type, postId, content) VALUES (?, ?, ?, ?, ?, ?)')
        .run(id, userId, actorId, type, postId || null, customContent || null);
    } catch (e) {
      console.error("Notify error:", e);
    }
  }

  // Update Notifications Migration to include content
  try {
    db.prepare("ALTER TABLE notifications ADD COLUMN content TEXT").run();
  } catch (e) {}

  app.get('/api/notifications/:userId', (req, res) => {
    try {
      const notes = db.prepare(`
        SELECT n.*, u.name as actorName, u.handle as actorHandle, u.avatar as actorAvatar, p.content as postContent
        FROM notifications n
        LEFT JOIN users u ON n.actorId = u.id
        LEFT JOIN posts p ON n.postId = p.id
        WHERE n.userId = ?
        ORDER BY n.createdAt DESC
        LIMIT 50
      `).all(req.params.userId);
      res.json(notes);
    } catch (e) {
      res.status(500).json({ error: 'Failed to fetch notifications' });
    }
  });

  app.post('/api/notifications/read', (req, res) => {
    const { userId } = req.body;
    db.prepare("UPDATE notifications SET status = 'read' WHERE userId = ?").run(userId);
    res.json({ success: true });
  });

  // Auth / User
  app.post('/api/auth/register', async (req, res) => {
    const { email: rawEmail, password, name, botTrap, securityAnswer } = req.body;
    const email = (rawEmail || '').toLowerCase().trim();
    
    // Honeypot check
    if (botTrap) {
      console.warn(`[SECURITY] Bot detected via honeypot from IP: ${req.ip}`);
      return res.status(403).json({ error: 'Похоже ты робот, епта.' });
    }

    // Security question (Check for "42")
    if (securityAnswer !== '42') {
      return res.status(400).json({ error: 'Неправильный ответ на главный вопрос жизни, вселенной и всего такого!' });
    }

    if (!rawEmail || !password) return res.status(400).json({ error: 'Email and password required' });

    const clientIp = (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || '').split(',')[0].trim();
    
    // IP Limit check (max 5 accounts per IP)
    try {
      const accountsResult = db.prepare('SELECT COUNT(*) as count FROM users WHERE ipAddress = ?').get(clientIp) as any;
      if (accountsResult?.count >= 5) {
        return res.status(429).json({ error: 'Слишком много аккаунтов на твоем IP, полегче епта.' });
      }
    } catch (e) {}

    const existingUser = db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(email) as any;
    
    if (existingUser) {
      return res.status(400).json({ error: 'Аккаунт уже существует. Если забыл пароль - создай новый с другой почтой или пиши админу.' });
    }

    try {
      const id = uuidv4();
      const hashedPassword = bcrypt.hashSync(password, 10);
      const rawHandle = email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '');
      const handle = rawHandle + Math.floor(Math.random() * 100);
      
      db.prepare('INSERT INTO users (id, name, handle, email, password, avatar, isEmailVerified, role, ipAddress) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)')
        .run(id, name || 'Пользователь', handle, email, hashedPassword, 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + id, 'user', clientIp);
      
      const user = db.prepare('SELECT id, name, handle, email, avatar, bio, squad, city, createdAt, isEmailVerified, role, ipAddress FROM users WHERE id = ?').get(id) as any;
      res.json(user);
    } catch (e) {
      console.error("Register error:", e);
      res.status(500).json({ error: 'Failed to register' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    const { email: rawEmail, password } = req.body;
    const email = (rawEmail || '').toLowerCase().trim();
    
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
    console.log(`[AUTH] Login attempt for: ${email}`);
    
    try {
      const user = db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(email) as any;
      if (!user) {
        console.log(`[AUTH] User not found: ${email} (Searching case-insensitive)`);
        return res.status(401).json({ error: 'Пользователь не найден' });
      }

      if (user.isBanned) {
        console.log(`[AUTH] Banned user attempted login: ${email}`);
        return res.status(401).json({ 
          error: 'Твой аккаунт забанен епта!'
        });
      }

      let isValid = false;
      try {
        if (user.password && user.password.startsWith('$')) {
          isValid = bcrypt.compareSync(password, user.password);
          if (!isValid) {
            console.log(`[AUTH] Bcrypt mismatch for ${email}. PassLen: ${password?.length}, HashLen: ${user.password?.length}, HashStart: ${user.password?.substring(0, 7)}`);
            // Fallback to plain text for legacy or accidental plain-text storage
            isValid = user.password === password;
            if (isValid) console.log(`[AUTH] Plain text fallback succeeded for ${email}`);
          }
        } else {
          isValid = user.password === password;
          if (!isValid) console.log(`[AUTH] Plain text mismatch for ${email}. PassLen: ${password?.length}, StoreLen: ${user.password?.length}`);
        }
      } catch (e) {
        console.error("[AUTH] Password comparison error:", e);
        isValid = user.password === password;
      }

      if (!isValid) {
        console.log(`[AUTH] Password MISMATCH for ${email}`);
        return res.status(401).json({ error: 'Неверный пароль' });
      }

      const { password: _, verificationCode: __, ...userWithoutPassword } = user;
      console.log(`[AUTH] Successful login for: ${email}`);
      res.json(userWithoutPassword);
    } catch (err) {
      console.error(`[AUTH] Critical login error for ${email}:`, err);
      res.status(500).json({ error: 'Internal server error during login' });
    }
  });

  app.get('/api/users/:id', (req, res) => {
    const user = db.prepare('SELECT id, name, handle, email, avatar, bio, squad, city, createdAt, role, isVerified, isBanned, warnings, isEmailVerified FROM users WHERE id = ?').get(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  });

  app.put('/api/users/:id', (req, res) => {
    const { name, handle, bio, avatar, squad, city } = req.body;
    try {
      db.prepare('UPDATE users SET name = ?, handle = ?, bio = ?, avatar = ?, squad = ?, city = ? WHERE id = ?')
        .run(name, handle, bio, avatar, squad, city, req.params.id);
      res.json({ success: true });
    } catch (e) {
      res.status(400).json({ error: 'Handle already taken or invalid' });
    }
  });

  // Admin API
  app.get('/api/admin/users', (req, res) => {
    const users = db.prepare('SELECT id, name, handle, email, avatar, role, isVerified, isBanned, warnings, createdAt FROM users').all();
    res.json(users);
  });

  app.post('/api/admin/users/:id/action', (req, res) => {
    const { type } = req.body; // ban, warn, verify
    const userId = req.params.id;

    if (type === 'ban') {
      db.prepare('UPDATE users SET isBanned = 1 - isBanned WHERE id = ?').run(userId);
    } else if (type === 'warn') {
      db.prepare('UPDATE users SET warnings = warnings + 1 WHERE id = ?').run(userId);
      createNotification(userId, 'admin', 'warning', undefined, 'Тебе выдали предупреждение за плохое поведение, епта. Веди себя ровно. Поддержка: @g0sting_goi (TG) / gorev-ilia@mail.ru');
    } else if (type === 'verify') {
      db.prepare('UPDATE users SET isVerified = 1 - isVerified WHERE id = ?').run(userId);
    }

    res.json({ success: true });
  });

  app.post('/api/admin/users/:id/reset-password', async (req, res) => {
    const { newPassword } = req.body;
    const userId = req.params.id;
    console.log(`[ADMIN] Password reset requested for userId: ${userId}`);
    
    if (!newPassword) {
      console.warn(`[ADMIN] Password reset failed: Missing newPassword`);
      return res.status(400).json({ error: 'Missing password' });
    }
    
    try {
      const hashedPassword = bcrypt.hashSync(newPassword, 10);
      const result = db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashedPassword, userId);
      
      if (result.changes === 0) {
        console.warn(`[ADMIN] Password reset failed: User ${userId} not found`);
        return res.status(404).json({ error: 'User not found' });
      }

      console.log(`[ADMIN] Password reset successful for user: ${userId}`);
      res.json({ success: true });
    } catch (e: any) {
      console.error(`[ADMIN] Password reset ERROR for user ${userId}:`, e);
      res.status(500).json({ error: e.message || 'Failed to reset password' });
    }
  });

  // Posts
  app.get('/api/posts', (req, res) => {
    const { userId, hashtag } = req.query;
    let query = `
      SELECT 
        p.id, p.content, p.authorId, p.media, p.hashtags, p.createdAt,
        u.name as authorName, u.handle as authorHandle, u.avatar as authorAvatar, u.isVerified as authorVerified,
        (SELECT COUNT(*) FROM likes l WHERE l.postId = p.id) as likesCount,
        (SELECT COUNT(*) FROM comments c WHERE c.postId = p.id) as commentsCount,
        (SELECT COUNT(*) FROM reposts r WHERE r.postId = p.id) as repostsCount
      FROM posts p
      JOIN users u ON p.authorId = u.id
    `;
    const params: any[] = [];

    if (userId && userId !== 'undefined' && userId !== '') {
      query += ' WHERE p.authorId = ?';
      params.push(userId);
    } else if (hashtag && hashtag !== 'undefined' && hashtag !== '') {
      query += ' WHERE p.hashtags LIKE ?';
      params.push(`%${hashtag}%`);
    }

    query += ' ORDER BY p.createdAt DESC LIMIT 50';
    const posts = db.prepare(query).all(...params);
    res.json(posts);
  });

  app.post('/api/posts', (req, res) => {
    const { content, authorId, media, hashtags } = req.body;
    
    if (!authorId) {
      console.error("Missing authorId in request body:", req.body);
      return res.status(400).json({ error: 'authorId is required' });
    }

    // Check if user exists to avoid foreign key violation
    const userExists = db.prepare('SELECT id FROM users WHERE id = ?').get(authorId);
    if (!userExists) {
      return res.status(401).json({ error: 'User does not exist. Please re-login.' });
    }

    const id = uuidv4();
    const hashtagsStr = hashtags ? JSON.stringify(hashtags) : '[]';
    const createdAt = new Date().toISOString();
    console.log(`Creating post with timestamp: ${createdAt}`);
    
    try {
      db.prepare('INSERT INTO posts (id, content, authorId, media, hashtags, createdAt) VALUES (?, ?, ?, ?, ?, ?)')
        .run(id, content || '', authorId, media || null, hashtagsStr, createdAt);

      // Update trends
      if (hashtags && Array.isArray(hashtags)) {
        for (const tag of hashtags) {
          db.prepare(`
            INSERT INTO trends (tag, count, lastUpdated) 
            VALUES (?, 1, CURRENT_TIMESTAMP)
            ON CONFLICT(tag) DO UPDATE SET count = count + 1, lastUpdated = CURRENT_TIMESTAMP
          `).run(tag);
        }
      }

      const newPost = db.prepare(`
        SELECT p.*, u.name as authorName, u.handle as authorHandle, u.avatar as authorAvatar
        FROM posts p
        JOIN users u ON p.authorId = u.id
        WHERE p.id = ?
      `).get(id);

      res.json(newPost);
    } catch (e: any) {
      console.error("Post creation error:", e);
      if (e.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
        res.status(401).json({ error: 'Session expired or user deleted. Please login again.' });
      } else {
        res.status(500).json({ error: 'Failed to create post' });
      }
    }
  });

  app.delete('/api/posts/:id', (req, res) => {
    try {
      const { userId } = req.body;
      if (!userId) return res.status(400).json({ error: 'User ID is required' });

      const post = db.prepare('SELECT authorId FROM posts WHERE id = ?').get(req.params.id) as any;
      const user = db.prepare('SELECT role FROM users WHERE id = ?').get(userId) as any;

      if (post && (post.authorId === userId || (user && user.role === 'admin'))) {
        // Manually delete dependent records to avoid foreign key constraint errors if cascades are missing
        db.prepare('DELETE FROM likes WHERE postId = ?').run(req.params.id);
        db.prepare('DELETE FROM comments WHERE postId = ?').run(req.params.id);
        db.prepare('DELETE FROM reposts WHERE postId = ?').run(req.params.id);
        db.prepare('DELETE FROM notifications WHERE postId = ?').run(req.params.id);

        db.prepare('DELETE FROM posts WHERE id = ?').run(req.params.id);
        res.json({ success: true });
      } else {
        res.status(403).json({ error: 'Permission denied or post not found' });
      }
    } catch (e) {
      console.error("Delete error:", e);
      res.status(500).json({ error: 'Failed to delete post' });
    }
  });

  // Likes
  app.get('/api/posts/:postId/likes/:userId', (req, res) => {
    const like = db.prepare('SELECT * FROM likes WHERE postId = ? AND userId = ?')
      .get(req.params.postId, req.params.userId);
    res.json({ liked: !!like });
  });

  app.post('/api/posts/:postId/likes', (req, res) => {
    const { userId } = req.body;
    try {
      db.prepare('INSERT INTO likes (postId, userId) VALUES (?, ?)').run(req.params.postId, userId);
      
      // Notify
      const post = db.prepare('SELECT authorId FROM posts WHERE id = ?').get(req.params.postId) as any;
      if (post) createNotification(post.authorId, userId, 'like', req.params.postId);
      
      res.json({ liked: true });
    } catch (e) {
      db.prepare('DELETE FROM likes WHERE postId = ? AND userId = ?').run(req.params.postId, userId);
      res.json({ liked: false });
    }
  });

  app.get('/api/posts/:postId/reposts/:userId', (req, res) => {
    const repost = db.prepare('SELECT * FROM reposts WHERE postId = ? AND userId = ?')
      .get(req.params.postId, req.params.userId);
    res.json({ reposted: !!repost });
  });

  app.post('/api/posts/:postId/reposts', (req, res) => {
    const { userId } = req.body;
    try {
      db.prepare('INSERT INTO reposts (postId, userId) VALUES (?, ?)').run(req.params.postId, userId);
      
      // Notify
      const post = db.prepare('SELECT authorId FROM posts WHERE id = ?').get(req.params.postId) as any;
      if (post) createNotification(post.authorId, userId, 'repost', req.params.postId);
      
      res.json({ reposted: true });
    } catch (e) {
      db.prepare('DELETE FROM reposts WHERE postId = ? AND userId = ?').run(req.params.postId, userId);
      res.json({ reposted: false });
    }
  });

  // Comments
  app.get('/api/posts/:postId/comments', (req, res) => {
    const comments = db.prepare(`
      SELECT c.*, u.name as authorName, u.handle as authorHandle, u.avatar as authorAvatar, u.isVerified as authorVerified
      FROM comments c
      JOIN users u ON c.authorId = u.id
      WHERE c.postId = ?
      ORDER BY c.createdAt ASC
    `).all(req.params.postId);
    res.json(comments);
  });

  app.post('/api/posts/:postId/comments', (req, res) => {
    const { content, authorId } = req.body;
    const id = uuidv4();
    try {
      db.prepare('INSERT INTO comments (id, postId, authorId, content) VALUES (?, ?, ?, ?)')
        .run(id, req.params.postId, authorId, content);
      
      // Notify
      const post = db.prepare('SELECT authorId FROM posts WHERE id = ?').get(req.params.postId) as any;
      if (post) createNotification(post.authorId, authorId, 'comment', req.params.postId);
      
      const newComment = db.prepare(`
        SELECT c.*, u.name as authorName, u.handle as authorHandle, u.avatar as authorAvatar, u.isVerified as authorVerified
        FROM comments c
        JOIN users u ON c.authorId = u.id
        WHERE c.id = ?
      `).get(id);
      
      res.json(newComment);
    } catch (e) {
      console.error("Comment creation error:", e);
      res.status(500).json({ error: 'Failed to add comment' });
    }
  });

  app.post('/api/follows', (req, res) => {
    const { followerId, followingId } = req.body;
    try {
      const isFollowing = db.prepare('SELECT * FROM follows WHERE followerId = ? AND followingId = ?').get(followerId, followingId);
      
      if (isFollowing) {
        db.prepare('DELETE FROM follows WHERE followerId = ? AND followingId = ?').run(followerId, followingId);
        res.json({ following: false });
      } else {
        db.prepare('INSERT INTO follows (followerId, followingId) VALUES (?, ?)').run(followerId, followingId);
        
        // Notify
        createNotification(followingId, followerId, 'follow');

        // Check for 500 followers milestone
        const followersCount = db.prepare('SELECT COUNT(*) as count FROM follows WHERE followingId = ?').get(followingId) as any;
        if (followersCount?.count === 500) {
          createNotification(followingId, 'admin', 'milestone', undefined, 'Поздравляем! У тебя 500 подписчиков. Теперь ты можешь подать заявку админу для получения золотого 42. Пиши в ТГ: @g0sting_goi или на почту: gorev-ilia@mail.ru');
        }
        
        res.json({ following: true });
      }
    } catch (e) {
      console.error("Follow toggle error:", e);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  app.get('/api/following/:followerId/:followingId', (req, res) => {
    const follow = db.prepare('SELECT * FROM follows WHERE followerId = ? AND followingId = ?')
      .get(req.params.followerId, req.params.followingId);
    res.json({ following: !!follow });
  });

  // Trends
  app.get('/api/trends', (req, res) => {
    try {
      const trends = db.prepare('SELECT * FROM trends ORDER BY count DESC LIMIT 10').all();
      res.json(trends || []);
    } catch (e) {
      console.error("Trends API error:", e);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Stats
  app.get('/api/users/:id/stats', (req, res) => {
    try {
      const postCount = db.prepare('SELECT COUNT(*) as count FROM posts WHERE authorId = ?').get(req.params.id) as any;
      const followersCount = db.prepare('SELECT COUNT(*) as count FROM follows WHERE followingId = ?').get(req.params.id) as any;
      const followingCount = db.prepare('SELECT COUNT(*) as count FROM follows WHERE followerId = ?').get(req.params.id) as any;
      
      res.json({ 
        postCount: postCount?.count || 0,
        followersCount: followersCount?.count || 0,
        followingCount: followingCount?.count || 0
      });
    } catch (e) {
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Search
  app.get('/api/search', (req, res) => {
    const { q } = req.query;
    if (!q) return res.json({ posts: [], users: [] });

    const searchTerm = `%${q}%`;
    try {
      const posts = db.prepare(`
        SELECT 
          p.id, p.content, p.authorId, p.media, p.hashtags, p.createdAt,
          u.name as authorName, u.handle as authorHandle, u.avatar as authorAvatar, u.isVerified as authorVerified,
          (SELECT COUNT(*) FROM likes l WHERE l.postId = p.id) as likesCount,
          (SELECT COUNT(*) FROM comments c WHERE c.postId = p.id) as commentsCount,
          (SELECT COUNT(*) FROM reposts r WHERE r.postId = p.id) as repostsCount
        FROM posts p
        JOIN users u ON p.authorId = u.id
        WHERE p.content LIKE ?
        ORDER BY p.createdAt DESC
        LIMIT 20
      `).all(searchTerm);

      const users = db.prepare(`
        SELECT id, name, handle, avatar, isVerified, bio
        FROM users
        WHERE name LIKE ? OR handle LIKE ?
        LIMIT 10
      `).all(searchTerm, searchTerm);

      res.json({ posts, users });
    } catch (e) {
      console.error("Search error:", q, e);
      res.status(500).json({ error: 'Search failed' });
    }
  });

  // Messaging API
  app.get('/api/conversations', (req, res) => {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: 'userId is required' });

    try {
      const conversations = db.prepare(`
        SELECT c.*, 
          (SELECT content FROM messages m WHERE m.conversationId = c.id ORDER BY m.createdAt DESC LIMIT 1) as lastMessage,
          (SELECT createdAt FROM messages m WHERE m.conversationId = c.id ORDER BY m.createdAt DESC LIMIT 1) as lastMessageTime
        FROM conversations c
        JOIN conversation_members cm ON c.id = cm.conversationId
        WHERE cm.userId = ?
        ORDER BY lastMessageTime DESC
      `).all(userId) as any[];

      // Enhance with participant info
      const enhanced = conversations.map(c => {
        const members = db.prepare(`
          SELECT u.id, u.name, u.handle, u.avatar
          FROM conversation_members cm
          JOIN users u ON cm.userId = u.id
          WHERE cm.conversationId = ?
        `).all(c.id);
        return { ...c, members };
      });

      res.json(enhanced);
    } catch (e) {
      console.error("Fetch conversations error:", e);
      res.status(500).json({ error: 'Failed to fetch conversations' });
    }
  });

  app.post('/api/conversations', (req, res) => {
    const { members, name, isGroup } = req.body; // members is array of userIds
    if (!members || !Array.isArray(members) || members.length < 2) {
      return res.status(400).json({ error: 'At least 2 members are required' });
    }

    try {
      // Check if direct conversation already exists if not a group
      if (!isGroup && members.length === 2) {
        const existing = db.prepare(`
          SELECT conversationId FROM conversation_members 
          WHERE userId IN (?, ?)
          GROUP BY conversationId
          HAVING COUNT(DISTINCT userId) = 2
          AND conversationId IN (SELECT id FROM conversations WHERE isGroup = 0)
          LIMIT 1
        `).get(members[0], members[1]) as any;

        if (existing) {
          const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(existing.conversationId) as any;
          const fullMembers = db.prepare(`
            SELECT u.id, u.name, u.handle, u.avatar
            FROM conversation_members cm
            JOIN users u ON cm.userId = u.id
            WHERE cm.conversationId = ?
          `).all(existing.conversationId);
          return res.json({ ...conv, members: fullMembers });
        }
      }

      const id = uuidv4();
      const creatorId = members[0]; // Assume first member is the one who initiated (sender)
      db.prepare('INSERT INTO conversations (id, name, isGroup, createdBy) VALUES (?, ?, ?, ?)')
        .run(id, name || null, isGroup ? 1 : 0, creatorId);

      const insertMember = db.prepare('INSERT INTO conversation_members (conversationId, userId, status) VALUES (?, ?, ?)');
      for (const memberId of members) {
        // First member (creator) is accepted, others are pending in direct chats
        const initialStatus = (isGroup || memberId === creatorId) ? 'accepted' : 'pending';
        insertMember.run(id, memberId, initialStatus);
      }

      const newConv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(id) as any;
      const fullMembers = db.prepare(`
        SELECT u.id, u.name, u.handle, u.avatar
        FROM conversation_members cm
        JOIN users u ON cm.userId = u.id
        WHERE cm.conversationId = ?
      `).all(id);
      
      res.json({ ...newConv, members: fullMembers });
    } catch (e) {
      console.error("Create conversation error:", e);
      res.status(500).json({ error: 'Failed to create conversation' });
    }
  });

  app.post('/api/conversations/:id/accept', (req, res) => {
    const { userId } = req.body;
    const conversationId = req.params.id;
    try {
      db.prepare("UPDATE conversation_members SET status = 'accepted' WHERE conversationId = ? AND userId = ?")
        .run(conversationId, userId);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: 'Failed to accept chat request' });
    }
  });

  app.patch('/api/conversations/:id', (req, res) => {
    const { name } = req.body;
    const conversationId = req.params.id;
    // For simplicity, we assume senderId is passed or known, but in a real app we'd get it from session
    // Since we don't have sessions, let's skip strict auth check for now or expect it in headers
    try {
      db.prepare('UPDATE conversations SET name = ? WHERE id = ?').run(name, conversationId);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: 'Failed to update group' });
    }
  });

  app.delete('/api/conversations/:id/members/:userId', (req, res) => {
    const { id: conversationId, userId } = req.params;
    console.log(`[API] Deleting member ${userId} from conversation ${conversationId}`);
    try {
      const result = db.prepare('DELETE FROM conversation_members WHERE conversationId = ? AND userId = ?').run(conversationId, userId);
      console.log(`[API] Delete result: ${result.changes} rows affected`);
      res.json({ success: true, changes: result.changes });
    } catch (e) {
      console.error("[API] Delete member error:", e);
      res.status(500).json({ error: 'Failed to remove member' });
    }
  });

  app.get('/api/conversations/:id/messages', (req, res) => {
    try {
      const messages = db.prepare(`
        SELECT m.*, 
               COALESCE(NULLIF(u.name, ''), u.handle) as senderName, 
               u.handle as senderHandle, 
               u.avatar as senderAvatar
        FROM messages m
        JOIN users u ON m.senderId = u.id
        WHERE m.conversationId = ?
        ORDER BY m.createdAt ASC
      `).all(req.params.id);
      res.json(messages);
    } catch (e) {
      console.error("Fetch messages error:", e);
      res.status(500).json({ error: 'Failed to fetch messages' });
    }
  });

  app.post('/api/conversations/:id/messages', (req, res) => {
    const { senderId, content } = req.body;
    const { id: conversationId } = req.params;
    if (!senderId || !content) return res.status(400).json({ error: 'senderId and content required' });

    try {
      // Check if conversation is accepted by all members (for direct chats)
      const pendingMembers = db.prepare('SELECT COUNT(*) as count FROM conversation_members WHERE conversationId = ? AND status = ?')
        .get(conversationId, 'pending') as any;
      
      const conv = db.prepare('SELECT isGroup FROM conversations WHERE id = ?').get(conversationId) as any;

      if (!conv.isGroup && pendingMembers?.count > 0) {
        return res.status(403).json({ error: 'Сначала дождись принятия заявки на чат, епта!' });
      }

      const id = uuidv4();
      db.prepare('INSERT INTO messages (id, conversationId, senderId, content) VALUES (?, ?, ?, ?)')
        .run(id, conversationId, senderId, content);

      const newMessage = db.prepare(`
        SELECT m.*, 
               COALESCE(NULLIF(u.name, ''), u.handle) as senderName, 
               u.handle as senderHandle, 
               u.avatar as senderAvatar
        FROM messages m
        JOIN users u ON m.senderId = u.id
        WHERE m.id = ?
      `).get(id);

      res.json(newMessage);
    } catch (e) {
      console.error("Send message error:", e);
      res.status(500).json({ error: 'Failed to send message' });
    }
  });

  // Global error handler
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error("Unhandled error:", err);
    res.status(500).json({ error: 'Internal server error' });
  });

  // Vite middleware
  if (process.env.NODE_ENV !== 'production') {
    console.log('[SYSTEM] Starting in DEVELOPMENT mode');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    console.log('[SYSTEM] Starting in PRODUCTION mode');
    const distPath = path.join(process.cwd(), 'dist');
    if (path.resolve(distPath) !== distPath) {
      console.warn(`[SYSTEM] distPath might be problematic: ${distPath}`);
    }
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[SYSTEM] Server running on http://localhost:${PORT}`);
    console.log(`[SYSTEM] NODE_ENV: ${process.env.NODE_ENV}`);
  });
}

startServer();
