/**
 * Controller Yêu Cầu Tour Thiết Kế Riêng (Custom Tour Controller)
 */

const CustomTourModel = require('../models/custom-tour.model');

const CustomTourController = {
  list(req, res) {
    try {
      const items = CustomTourModel.findAll({
        status: req.query.status,
        search: req.query.search
      });
      return res.json({ status: 'success', data: items });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  create(req, res) {
    try {
      const { destination, estimatedDate, guestsCount, budget, styles, requirements, contactName, contactPhone, contactEmail } = req.body;
      if (!destination || !contactPhone) {
        return res.status(400).json({
          status: 'error',
          message: 'Vui lòng nhập điểm đến mong muốn và số điện thoại nhận tư vấn.'
        });
      }
      const created = CustomTourModel.create({
        userId: req.user?.id || null,
        destination,
        estimatedDate: estimatedDate || '18/12/2026 — 20/12/2026',
        guestsCount,
        budget,
        styles,
        requirements,
        contactName,
        contactPhone,
        contactEmail
      });
      return res.status(201).json({
        status: 'success',
        message: 'Đã gửi yêu cầu thiết kế tour riêng! Mây sẽ phản hồi trong 24 giờ.',
        data: created
      });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  },

  updateQuote(req, res) {
    try {
      const updated = CustomTourModel.updateQuote(req.params.id, req.body);
      if (!updated) {
        return res.status(404).json({ status: 'error', message: 'Không tìm thấy yêu cầu tour riêng.' });
      }
      return res.json({ status: 'success', data: updated });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  }
};

module.exports = CustomTourController;
