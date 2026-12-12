/**
 * Model Blog Trải Nghiệm Du Lịch (Blog Model)
 */

const db = require('../config/database');
const SupabaseSync = require('../services/supabase-sync.service');

const BlogModel = {
  findAll(filters = {}) {
    db.load();
    let posts = [...(db.data.blogPosts || [])];

    if (filters.category && filters.category !== 'Tất cả') {
      posts = posts.filter(p => p.category === filters.category);
    }
    if (filters.status && filters.status !== 'ALL') {
      posts = posts.filter(p => p.status === filters.status);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      posts = posts.filter(
        p =>
          p.title.toLowerCase().includes(q) ||
          (p.summary || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
      );
    }

    return posts.map(p => {
      const linkedTour = p.tourId ? db.data.tours.find(t => t.id === p.tourId) : null;
      return {
        ...p,
        linkedTour
      };
    });
  },

  findById(id) {
    db.load();
    const post = (db.data.blogPosts || []).find(p => p.id === id || p.slug === id);
    if (!post) return null;

    const linkedTour = post.tourId ? db.data.tours.find(t => t.id === post.tourId) : null;
    return {
      ...post,
      linkedTour
    };
  },

  create(data) {
    db.load();
    if (!db.data.blogPosts) db.data.blogPosts = [];

    const newPost = {
      id: `blog-${Date.now()}`,
      title: data.title,
      slug: (data.title || 'bai-viet').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      category: data.category || 'Kinh nghiệm',
      readTime: data.readTime || '5 phút đọc',
      summary: data.summary || '',
      content: data.content || [],
      tip: data.tip || '',
      coverImage: data.coverImage || 'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?w=800',
      authorName: data.authorName || 'Ban biên tập Mây',
      tourId: data.tourId || null,
      status: data.status || 'Xuất bản',
      publishedAt: new Date().toISOString()
    };

    db.data.blogPosts.unshift(newPost);
    db.save();
    SupabaseSync.fireAndForget(() => SupabaseSync.upsertBlogPost(newPost, data.authorId || 'usr-operator-01'), 'Supabase Blog Create');
    return newPost;
  },

  updateStatus(id, status) {
    db.load();
    const post = (db.data.blogPosts || []).find(p => p.id === id);
    if (!post) return null;
    post.status = status;
    db.save();
    SupabaseSync.fireAndForget(() => SupabaseSync.upsertBlogPost(post, post.authorId || 'usr-operator-01'), 'Supabase Blog Status');
    return post;
  }
};

module.exports = BlogModel;
