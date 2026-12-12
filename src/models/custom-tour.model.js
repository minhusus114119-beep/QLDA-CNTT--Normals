/**
 * Model Yêu Cầu Tour Thiết Kế Riêng (Custom Tour Model)
 */

const db = require('../config/database');
const SupabaseSync = require('../services/supabase-sync.service');

const CustomTourModel = {
  findAll(filters = {}) {
    db.load();
    let list = [...(db.data.customTourRequests || [])];

    if (filters.status && filters.status !== 'ALL') {
      list = list.filter(r => r.status === filters.status);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        r =>
          (r.requestCode || '').toLowerCase().includes(q) ||
          (r.contactName || '').toLowerCase().includes(q) ||
          (r.destination || '').toLowerCase().includes(q)
      );
    }

    return list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  },

  findById(id) {
    db.load();
    return (db.data.customTourRequests || []).find(r => r.id === id || r.requestCode === id) || null;
  },

  create(data) {
    db.load();
    if (!db.data.customTourRequests) db.data.customTourRequests = [];

    const seq = db.data.customTourRequests.length + 21;
    const newReq = {
      id: `ct-${Date.now()}`,
      requestCode: `YC0${seq}`,
      userId: data.userId || null,
      destination: data.destination,
      estimatedDate: data.estimatedDate,
      durationDays: parseInt(data.durationDays, 10) || 3,
      guestsCount: data.guestsCount || '2 người lớn',
      budget: data.budget || '3.000.000đ — 5.000.000đ',
      styles: data.styles || ['Nghỉ dưỡng'],
      requirements: data.requirements || '',
      contactName: data.contactName || 'Khách hàng',
      contactPhone: data.contactPhone,
      contactEmail: data.contactEmail || '',
      quotedPrice: null,
      status: 'Mới nhận',
      createdAt: new Date().toISOString()
    };

    db.data.customTourRequests.push(newReq);
    db.save();
    SupabaseSync.fireAndForget(() => SupabaseSync.upsertCustomTourRequest(newReq), 'Supabase CustomTour Create');
    return newReq;
  },

  updateQuote(id, { quotedPrice, status, note }) {
    db.load();
    const item = (db.data.customTourRequests || []).find(r => r.id === id || r.requestCode === id);
    if (!item) return null;

    if (quotedPrice !== undefined) item.quotedPrice = parseInt(quotedPrice, 10);
    if (status) item.status = status;
    if (note !== undefined) item.operatorNote = note;
    item.updatedAt = new Date().toISOString();

    db.save();
    SupabaseSync.fireAndForget(() => SupabaseSync.upsertCustomTourRequest(item), 'Supabase CustomTour Quote');
    return item;
  }
};

module.exports = CustomTourModel;
