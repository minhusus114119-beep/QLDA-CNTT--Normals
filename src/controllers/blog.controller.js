/**
 * Controller Blog Trải Nghiệm Du Lịch (Blog Controller)
 */

const BlogModel = require('../models/blog.model');

const BlogController = {
  list(req, res) {
    try {
      const items = BlogModel.findAll({
        category: req.query.category,
        status: req.query.status,
        search: req.query.search
      });
      return res.json({ status: 'success', data: items });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  detail(req, res) {
    try {
      const post = BlogModel.findById(req.params.id);
      if (!post) {
        return res.status(404).json({ status: 'error', message: 'Không tìm thấy bài viết.' });
      }
      return res.json({ status: 'success', data: post });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  create(req, res) {
    try {
      const { title, category, summary, content, tip, coverImage, tourId, status } = req.body;
      if (!title) {
        return res.status(400).json({ status: 'error', message: 'Tiêu đề bài viết không được để trống.' });
      }
      const created = BlogModel.create({
        title,
        category,
        summary,
        content: Array.isArray(content) ? content : [{ heading: '', body: content || summary || '' }],
        tip,
        coverImage,
        tourId,
        status: status || 'Xuất bản',
        authorName: req.user?.fullName || 'Ban biên tập Mây'
      });
      return res.status(201).json({ status: 'success', data: created });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  updateStatus(req, res) {
    try {
      const updated = BlogModel.updateStatus(req.params.id, req.body.status);
      if (!updated) {
        return res.status(404).json({ status: 'error', message: 'Không tìm thấy bài viết.' });
      }
      return res.json({ status: 'success', data: updated });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  }
};

module.exports = BlogController;
